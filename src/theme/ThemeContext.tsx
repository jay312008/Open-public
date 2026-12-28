import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSharedValue, withTiming, SharedValue, Easing } from 'react-native-reanimated';
import { DARK_COLORS, LIGHT_COLORS, ThemeColors, ThemeMode } from './tokens';

const THEME_STORAGE_KEY = 'learnymol_theme_mode_v1';
const BG_STYLE_STORAGE_KEY = 'learnymol_bg_style_v1';

export type BackgroundStyleId = 'pink' | 'blue' | 'red' | 'yellow';

export const BACKGROUND_STYLE_OPTIONS: { id: BackgroundStyleId; label: string; swatch: string }[] = [
  { id: 'pink', label: 'Light Pink', swatch: '#FFE3DC' },
  { id: 'blue', label: 'Light Blue', swatch: '#DCEEFF' },
  { id: 'red', label: 'Light Red', swatch: '#FFD6D6' },
  { id: 'yellow', label: 'Light Yellow', swatch: '#FFF0B8' },
];

interface ThemeContextValue {
  mode: ThemeMode;
  resolvedMode: 'light' | 'dark';
  isDark: boolean;
  colors: ThemeColors;
  backgroundStyle: BackgroundStyleId;
  reducedMotion: boolean;
  themeProgress: SharedValue<number>; // 0 = light, 1 = dark
  setMode: (mode: ThemeMode) => void;
  setBackgroundStyle: (style: BackgroundStyleId) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [backgroundStyle, setBackgroundStyleState] = useState<BackgroundStyleId>('pink');
  const [reducedMotion, setReducedMotion] = useState(false);

  const resolvedMode: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = resolvedMode === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const themeProgress = useSharedValue(isDark ? 1 : 0);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setModeState(saved);
      }
    });
    AsyncStorage.getItem(BG_STYLE_STORAGE_KEY).then((saved) => {
      if (saved === 'pink' || saved === 'blue' || saved === 'red' || saved === 'yellow') {
        setBackgroundStyleState(saved);
      }
    });
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    themeProgress.value = withTiming(isDark ? 1 : 0, {
      duration: reducedMotion ? 0 : 420,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [isDark, reducedMotion, themeProgress]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.backgroundColor = colors.background;
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    if (document.body) {
      document.body.style.backgroundColor = colors.background;
    }
  }, [colors.background, isDark]);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next)
      .then(() => {
        if (Platform.OS === 'android') {
          try {
            const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
            scheduleAndroidWidgetRefresh();
          } catch {}
        }
      })
      .catch(() => {});
  };

  const setBackgroundStyle = (next: BackgroundStyleId) => {
    setBackgroundStyleState(next);
    AsyncStorage.setItem(BG_STYLE_STORAGE_KEY, next).catch(() => {});
  };

  const toggleTheme = () => {
    setMode(isDark ? 'light' : 'dark');
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolvedMode,
      isDark,
      colors,
      backgroundStyle,
      reducedMotion,
      themeProgress,
      setMode,
      setBackgroundStyle,
      toggleTheme,
    }),
    [mode, resolvedMode, isDark, colors, backgroundStyle, reducedMotion, themeProgress]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
