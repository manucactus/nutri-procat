import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.js';
import { THEMES } from '../lib/themes.js';

const ThemeContext = createContext(null);

const LOCAL_THEME_KEY = 'nutri_procat_theme';
const LOCAL_MODE_KEY = 'nutri_procat_color_mode';
const LOCAL_STEP_KEY = 'nutri_procat_step';
const LOCAL_BG_KEY = 'nutri_procat_bg_prefs';

function readStoredBgPrefs() {
  try {
    const raw = localStorage.getItem(LOCAL_BG_KEY);
    if (!raw) return { enabled: true, intensity: 1.0 };
    const parsed = JSON.parse(raw);
    const intensity = Number(parsed.intensity);
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      intensity: !Number.isNaN(intensity) ? Math.max(0.4, Math.min(1.6, intensity)) : 1.0,
    };
  } catch {
    return { enabled: true, intensity: 1.0 };
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => localStorage.getItem(LOCAL_THEME_KEY) || 'matcha');
  const [colorMode, setColorModeState] = useState(
    () => localStorage.getItem(LOCAL_MODE_KEY) || 'system'
  );
  const [portionStep, setPortionStepState] = useState(
    () => Number(localStorage.getItem(LOCAL_STEP_KEY) || '0.5') || 0.5
  );
  const [bgPrefs, setBgPrefsState] = useState(() => readStoredBgPrefs());
  const [resolvedMode, setResolvedMode] = useState('light');

  useEffect(() => {
    document.documentElement.dataset.bgEnabled = bgPrefs.enabled ? '1' : '0';
  }, [bgPrefs.enabled]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    function apply() {
      const effective = colorMode === 'system' ? (media.matches ? 'dark' : 'light') : colorMode;
      setResolvedMode(effective);
      document.documentElement.dataset.theme = theme;
      document.documentElement.dataset.mode = effective;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        const themeObj = THEMES.find((t) => t.id === theme);
        metaTheme.setAttribute(
          'content',
          effective === 'dark' ? '#0f140b' : themeObj?.swatch || '#68b522'
        );
      }
    }

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme, colorMode]);

  function hydrateFromServer(prefs) {
    if (!prefs) return;
    if (prefs.theme) {
      setThemeState(prefs.theme);
      localStorage.setItem(LOCAL_THEME_KEY, prefs.theme);
    }
    if (prefs.colorMode) {
      setColorModeState(prefs.colorMode);
      localStorage.setItem(LOCAL_MODE_KEY, prefs.colorMode);
    }
    if (prefs.portionStep) {
      const s = Number(prefs.portionStep) === 1 ? 1 : 0.5;
      setPortionStepState(s);
      localStorage.setItem(LOCAL_STEP_KEY, String(s));
    }
  }

  async function updatePreferences(partial, syncServer = true) {
    if (partial.theme !== undefined) {
      setThemeState(partial.theme);
      localStorage.setItem(LOCAL_THEME_KEY, partial.theme);
    }
    if (partial.colorMode !== undefined) {
      setColorModeState(partial.colorMode);
      localStorage.setItem(LOCAL_MODE_KEY, partial.colorMode);
    }
    if (partial.portionStep !== undefined) {
      const s = Number(partial.portionStep) === 1 ? 1 : 0.5;
      setPortionStepState(s);
      localStorage.setItem(LOCAL_STEP_KEY, String(s));
    }
    if (syncServer) {
      try {
        await apiRequest('/preferences', { method: 'PUT', body: partial });
      } catch {
        // Ignore if not logged in yet
      }
    }
  }

  function updateBgPrefs(partial) {
    setBgPrefsState((prev) => {
      const next = {
        enabled: partial.enabled !== undefined ? Boolean(partial.enabled) : prev.enabled,
        intensity:
          partial.intensity !== undefined && !Number.isNaN(Number(partial.intensity))
            ? Math.max(0.4, Math.min(1.6, Number(partial.intensity)))
            : prev.intensity,
      };
      try {
        localStorage.setItem(LOCAL_BG_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      document.documentElement.dataset.bgEnabled = next.enabled ? '1' : '0';
      return next;
    });
  }

  return (
    <ThemeContext.Provider
      value={{
        theme,
        colorMode,
        resolvedMode,
        portionStep,
        bgPrefs,
        hydrateFromServer,
        updatePreferences,
        updateBgPrefs,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
