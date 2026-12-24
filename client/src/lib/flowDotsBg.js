/**
 * FlowDotsBg — Topographic Flow-Field Dotted Waves Engine (Canvas 2D)
 * Zero dependencies · Theme-aware (dark & light modes) · 60fps mobile-safe.
 *
 * Reads CSS custom properties on :root:
 *   --bg-wave-1 .. --bg-wave-5 (fallback: --accent, --accent-2)
 *   data-mode="dark" | "light" on <html>
 */

const DEFAULT_PALETTE_LIGHT = ['#4d8f18', '#6eb823', '#99c922', '#c4b51d', '#2f9e66'];
const DEFAULT_PALETTE_DARK = ['#5ea81e', '#8cd62d', '#b9e838', '#e0d846', '#4ade80'];

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function parseColorToRgb(raw, fallbackHex) {
  const str = (raw || '').trim();
  if (str.startsWith('#')) {
    let hex = str.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 6) {
      const n = parseInt(hex, 16);
      if (!Number.isNaN(n)) {
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      }
    }
  }
  const rgbMatch = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const n = parseInt((fallbackHex || '#68b522').slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class FlowDotsEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.enabled = options.enabled !== undefined ? Boolean(options.enabled) : true;
    this.intensity = clamp(Number(options.intensity) || 1.0, 0.4, 1.6);
    this.dotScale = clamp(Number(options.dotScale) || 0.6, 0.35, 1.8);
    this.speed = clamp(Number(options.speed) || 1.1, 0.25, 2.0);

    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.t = 0;
    this.isDark = false;
    this.rgbs = DEFAULT_PALETTE_LIGHT.map((h) => parseColorToRgb(h, h));

    this.pointer = { x: -999, y: -999, active: false };
    this.pulse = { x: 0, y: 0, r: 0, alpha: 0 };

    this.rafId = null;
    this.running = false;
    this.reducedMotion = false;
    this._resizeTimer = null;

    this._onResize = this._handleResize.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onVisibility = this._handleVisibility.bind(this);
    this._onMotionChange = this._handleMotionChange.bind(this);
    this._tick = this._step.bind(this);
  }

  start() {
    if (!this.canvas || !this.ctx || typeof window === 'undefined') return;

    this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.reducedMotion = Boolean(this._mq && this._mq.matches);
    if (this._mq && this._mq.addEventListener) {
      this._mq.addEventListener('change', this._onMotionChange);
    }

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });
    document.addEventListener('mouseleave', this._onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);

    this.refreshTheme();
    this._resizeNow();
    this._syncRunState();
  }

  destroy() {
    this._stopLoop();
    if (this._resizeTimer) clearTimeout(this._resizeTimer);
    if (this._mq && this._mq.removeEventListener) {
      this._mq.removeEventListener('change', this._onMotionChange);
    }
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    document.removeEventListener('mouseleave', this._onPointerLeave);
    document.removeEventListener('visibilitychange', this._onVisibility);
  }

  setOptions({ enabled, intensity, dotScale, speed } = {}) {
    if (enabled !== undefined) this.enabled = Boolean(enabled);
    if (intensity !== undefined && !Number.isNaN(Number(intensity))) {
      this.intensity = clamp(Number(intensity), 0.4, 1.6);
    }
    if (dotScale !== undefined && !Number.isNaN(Number(dotScale))) {
      this.dotScale = clamp(Number(dotScale), 0.35, 1.8);
    }
    if (speed !== undefined && !Number.isNaN(Number(speed))) {
      this.speed = clamp(Number(speed), 0.25, 2.0);
    }
    this._syncRunState();
  }

  refreshTheme() {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    this.isDark = root.dataset.mode === 'dark';
    const styles = getComputedStyle(root);
    const fallbacks = this.isDark ? DEFAULT_PALETTE_DARK : DEFAULT_PALETTE_LIGHT;

    const accent = styles.getPropertyValue('--accent').trim();
    const accent2 = styles.getPropertyValue('--accent-2').trim();

    this.rgbs = [1, 2, 3, 4, 5].map((idx) => {
      const raw =
        styles.getPropertyValue(`--bg-wave-${idx}`).trim() ||
        (idx === 1 ? accent : idx === 2 ? accent2 : '') ||
        fallbacks[idx - 1];
      return parseColorToRgb(raw, fallbacks[idx - 1]);
    });

    if (this.enabled && this.reducedMotion) {
      this._renderFrame(false);
    }
  }

  _syncRunState() {
    if (!this.enabled) {
      this._stopLoop();
      if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h);
      return;
    }
    if (this.reducedMotion) {
      this._stopLoop();
      this._renderFrame(false);
      return;
    }
    if (!document.hidden) {
      this._startLoop();
    }
  }

  _startLoop() {
    if (this.running) return;
    this.running = true;
    this.rafId = window.requestAnimationFrame(this._tick);
  }

  _stopLoop() {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _handleResize() {
    if (this._resizeTimer) clearTimeout(this._resizeTimer);
    this._resizeTimer = setTimeout(() => {
      this._resizeNow();
      if (this.enabled && this.reducedMotion) this._renderFrame(false);
    }, 90);
  }

  _resizeNow() {
    if (!this.canvas || !this.ctx) return;
    this.w = Math.max(240, window.innerWidth || 360);
    this.h = Math.max(320, window.innerHeight || 640);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _handlePointerMove(e) {
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    this.pointer.active = true;
  }

  _handlePointerLeave() {
    this.pointer.active = false;
  }

  _handlePointerDown(e) {
    if (!this.enabled || this.reducedMotion) return;
    this.pulse.x = e.clientX;
    this.pulse.y = e.clientY;
    this.pulse.r = 12;
    this.pulse.alpha = 0.95;
  }

  _handleVisibility() {
    if (document.hidden) {
      this._stopLoop();
    } else if (this.enabled && !this.reducedMotion) {
      this._startLoop();
    }
  }

  _handleMotionChange(e) {
    this.reducedMotion = Boolean(e.matches);
    this._syncRunState();
  }

  _step() {
    if (!this.running) return;
    this._renderFrame(true);
    this.rafId = window.requestAnimationFrame(this._tick);
  }

  _renderFrame(advance) {
    const ctx = this.ctx;
    const W = this.w;
    const H = this.h;
    if (!ctx || !W || !H) return;

    if (advance) {
      this.t += 0.014 * this.speed;
      if (this.pulse.alpha > 0.015) {
        this.pulse.r += 5.4 * this.speed;
        this.pulse.alpha *= 0.955;
      } else {
        this.pulse.alpha = 0;
      }
    }

    ctx.clearRect(0, 0, W, H);

    const rgbs = this.rgbs;
    const t = this.t;
    const isNarrow = W < 540;
    const rows = isNarrow ? 22 : 28;
    const cols = isNarrow ? 30 : Math.min(62, Math.max(40, Math.round(W / 22)));
    const ampScale = 0.72 + this.intensity * 0.28;
    // Equal or slightly stronger pigment visibility in light mode behind translucent white cards
    const alphaScale = clamp((this.isDark ? 0.86 : 0.94) * (0.75 + this.intensity * 0.28), 0.4, 1.0);
    const maxPulseDist = Math.max(W, H) * 0.78;
    const pulseActive = this.pulse.alpha > 0.02 && this.pulse.r < maxPulseDist;

    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const baseY = -18 + v * (H + 36);

      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1);
        let px = -14 + u * (W + 28);

        // Multi-octave harmonic topographic flow displacement
        const f1 = Math.sin(u * 5.5 + v * 3.2 + t * 0.9) * 26 * ampScale;
        const f2 = Math.cos(u * 9.0 - v * 6.5 - t * 1.15) * 14 * ampScale;
        const f3 = Math.sin((u + v) * 11.0 + t * 0.65) * 8 * ampScale;
        let py = baseY + f1 + f2 + f3;
        px += Math.cos(v * 6.0 + u * 4.0 + t * 0.8) * 10 * ampScale;

        let energy = (f1 + f2 + 40) / 80;

        if (this.pointer.active) {
          const dx = px - this.pointer.x;
          const dy = py - this.pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < 165 && d > 1) {
            const k = 1 - d / 165;
            px += (-dy / d) * k * 22 + (dx / d) * k * 13;
            py += (dx / d) * k * 22 + (dy / d) * k * 13;
            energy = Math.min(1, energy + k * 0.62);
          }
        }

        if (pulseActive) {
          const pd = Math.abs(Math.hypot(px - this.pulse.x, py - this.pulse.y) - this.pulse.r);
          if (pd < 46) {
            const pk = (1 - pd / 46) * this.pulse.alpha;
            py -= pk * 18;
            energy = Math.min(1, energy + pk * 0.72);
          }
        }

        // Smooth 5-color harmonic interpolation across crests & diagonal wave phase
        const tCol = (((energy * 2.6 + u * 1.6 + v * 1.2 + Math.sin(t * 0.3) * 0.4) % 5) + 5) % 5;
        const i0 = Math.floor(tCol);
        const i1 = (i0 + 1) % 5;
        const frac = tCol - i0;
        const cA = rgbs[i0];
        const cB = rgbs[i1];
        const cr = (cA[0] + (cB[0] - cA[0]) * frac) | 0;
        const cg = (cA[1] + (cB[1] - cA[1]) * frac) | 0;
        const cb = (cA[2] + (cB[2] - cA[2]) * frac) | 0;

        // Topographic contour ridge emphasis
        const ridge = Math.pow(Math.abs(Math.sin(energy * Math.PI * 2.2)), 1.55);
        const rad = (1.1 + ridge * 2.55) * this.dotScale;
        const alpha = Math.min(0.96, ((this.isDark ? 0.25 : 0.32) + ridge * 0.62) * alphaScale);

        ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
