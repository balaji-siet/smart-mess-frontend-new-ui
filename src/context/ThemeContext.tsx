import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  canvas: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  cardUpper: string;
  cardLower: string;
  inputBg: string;
  inputBorder: string;
  secondaryPillBg: string;
  secondaryPillBorder: string;
  hairline: string;
}

export interface ThemeContextValue {
  themeMode: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  colors: ThemeColors;
  statusBarStyle: 'light-content' | 'dark-content';
}

const THEME_STORAGE_KEY = 'SMART_MESS_THEME_MODE';

const DARK_COLORS: ThemeColors = {
  canvas: '#050505',
  textPrimary: '#FFFFFF',
  textSecondary: '#D6D3D1',
  textMuted: '#A8A29E',
  cardUpper: 'rgba(12, 9, 8, 0.56)',
  cardLower: 'rgba(14, 14, 16, 0.84)',
  inputBg: 'rgba(14, 14, 16, 0.82)',
  inputBorder: 'rgba(255, 255, 255, 0.16)',
  secondaryPillBg: 'rgba(18, 18, 20, 0.82)',
  secondaryPillBorder: 'rgba(255, 255, 255, 0.18)',
  hairline: 'rgba(255, 255, 255, 0.10)',
};

const LIGHT_COLORS: ThemeColors = {
  canvas: '#F3F0EC',
  textPrimary: '#1A1918',
  textSecondary: '#57534E',
  textMuted: '#6A6663',
  cardUpper: 'rgba(255, 255, 255, 0.44)',
  cardLower: 'rgba(255, 255, 255, 0.68)',
  inputBg: 'rgba(255, 255, 255, 0.62)',
  inputBorder: 'rgba(255, 255, 255, 0.85)',
  secondaryPillBg: 'rgba(255, 255, 255, 0.72)',
  secondaryPillBorder: 'rgba(255, 255, 255, 0.85)',
  hairline: 'rgba(26, 25, 24, 0.08)',
};

const ThemeContext = createContext<ThemeContextValue>({
  themeMode: 'dark',
  isDark: true,
  toggleTheme: () => {},
  setThemeMode: () => {},
  colors: DARK_COLORS,
  statusBarStyle: 'light-content',
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'dark' || stored === 'light') {
          setThemeModeState(stored);
        }
      })
      .catch((err) => {
        console.warn('[ThemeContext] Failed to load theme mode:', err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch((err) => {
      console.warn('[ThemeContext] Failed to persist theme mode:', err);
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch((err) => {
        console.warn('[ThemeContext] Failed to persist theme mode:', err);
      });
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = themeMode === 'dark';
    return {
      themeMode,
      isDark,
      toggleTheme,
      setThemeMode,
      colors: isDark ? DARK_COLORS : LIGHT_COLORS,
      statusBarStyle: isDark ? 'light-content' : 'dark-content',
    };
  }, [themeMode, toggleTheme, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextValue => useContext(ThemeContext);
