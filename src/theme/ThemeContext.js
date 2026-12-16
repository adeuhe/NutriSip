import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { PALETTE, getTheme } from '../theme';

const TRANSITION_DURATION_MS = 300;

const ThemeContext = createContext(null);

function buildAnimatedColors(progress) {
  const keys = [
    'bg',
    'surface',
    'surfaceMuted',
    'text',
    'muted',
    'border',
    'brand',
    'onBrand',
    'danger',
    'overlay',
  ];
  const animated = {};
  for (const key of keys) {
    animated[key] = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [PALETTE.light[key], PALETTE.dark[key]],
    });
  }
  animated.gradeText = {
    A: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [PALETTE.light.gradeText.A, PALETTE.dark.gradeText.A],
    }),
    B: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [PALETTE.light.gradeText.B, PALETTE.dark.gradeText.B],
    }),
    C: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [PALETTE.light.gradeText.C, PALETTE.dark.gradeText.C],
    }),
    D: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [PALETTE.light.gradeText.D, PALETTE.dark.gradeText.D],
    }),
  };
  return animated;
}

export function ThemeProvider({ initialDarkMode = false, onThemeChange, children }) {
  const [isDarkMode, setIsDarkMode] = useState(Boolean(initialDarkMode));
  const [statusBarStyle, setStatusBarStyle] = useState(
    initialDarkMode ? 'light-content' : 'dark-content'
  );
  const [progress] = useState(() => new Animated.Value(initialDarkMode ? 1 : 0));
  const animRef = useRef(null);
  const statusTimerRef = useRef(null);
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    if (AccessibilityInfo?.isReduceMotionEnabled) {
      AccessibilityInfo.isReduceMotionEnabled()
        .then(enabled => {
          if (mounted) reduceMotionRef.current = Boolean(enabled);
        })
        .catch(() => {});
    }
    const sub = AccessibilityInfo?.addEventListener?.('reduceMotionChanged', enabled => {
      reduceMotionRef.current = Boolean(enabled);
    });
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    return () => {
      animRef.current?.stop?.();
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const setDarkMode = (next, { animate = true } = {}) => {
    const target = Boolean(next);
    animRef.current?.stop?.();
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
      statusTimerRef.current = null;
    }

    setIsDarkMode(target);
    if (onThemeChange) {
      onThemeChange(target);
    }

    if (!animate || reduceMotionRef.current) {
      progress.setValue(target ? 1 : 0);
      setStatusBarStyle(target ? 'light-content' : 'dark-content');
      return;
    }

    statusTimerRef.current = setTimeout(() => {
      setStatusBarStyle(target ? 'light-content' : 'dark-content');
      statusTimerRef.current = null;
    }, Math.round(TRANSITION_DURATION_MS / 2));

    const anim = Animated.timing(progress, {
      toValue: target ? 1 : 0,
      duration: TRANSITION_DURATION_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start(() => {
      if (animRef.current === anim) {
        animRef.current = null;
      }
    });
  };

  const toggleTheme = () => {
    setDarkMode(!isDarkMode, { animate: true });
  };

  const colors = useMemo(() => buildAnimatedColors(progress), [progress]);
  const staticColors = useMemo(() => getTheme(isDarkMode), [isDarkMode]);

  const value = useMemo(
    () => ({
      isDarkMode,
      progress,
      colors,
      staticColors,
      statusBarStyle,
      toggleTheme,
      setDarkMode,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isDarkMode, statusBarStyle, colors, staticColors, progress]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * Hook untuk mengakses tema animasi.
 * Jika dipanggil di luar ThemeProvider (mis. unit test komponen terisolasi),
 * mengembalikan fallback aman berbasis PALETTE.light.
 */
export function useTheme(fallbackDarkMode = false) {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  const staticFallback = getTheme(fallbackDarkMode);
  return {
    isDarkMode: Boolean(fallbackDarkMode),
    progress: null,
    colors: staticFallback,
    staticColors: staticFallback,
    statusBarStyle: fallbackDarkMode ? 'light-content' : 'dark-content',
    toggleTheme: () => {},
    setDarkMode: () => {},
  };
}
