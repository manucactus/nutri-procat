import React, { useEffect, useRef } from 'react';
import { useTheme } from '../context/ThemeContext.jsx';
import { FlowDotsEngine } from '../lib/flowDotsBg.js';

export default function FlowDotsBackground() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const { theme, resolvedMode, bgPrefs } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = new FlowDotsEngine(canvas, {
      enabled: bgPrefs.enabled,
      intensity: bgPrefs.intensity,
      dotScale: 0.6,
      speed: 1.1,
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setOptions({
      enabled: bgPrefs.enabled,
      intensity: bgPrefs.intensity,
      dotScale: 0.6,
      speed: 1.1,
    });
  }, [bgPrefs.enabled, bgPrefs.intensity]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    // Wait one frame so CSS variables on <html data-theme data-mode> settle before sampling
    const raf = window.requestAnimationFrame(() => {
      engine.refreshTheme();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [theme, resolvedMode]);

  return (
    <div className="flow-bg-root" aria-hidden="true">
      <canvas ref={canvasRef} className="flow-bg-canvas" />
    </div>
  );
}
