import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Keeps the device screen awake while active = true on BOTH:
 * - Mobile (Android / iOS) via expo-keep-awake
 * - Web (Chrome / Safari / Edge / Android Chrome) via Screen Wake Lock API (navigator.wakeLock)
 * Automatically re-acquires the web wake lock when returning to the tab,
 * and releases it cleanly on unmount or when active becomes false.
 */
export function useKeepScreenAwake(active: boolean, tag = 'learnly-live-teacher'): boolean {
  const [awakeActive, setAwakeActive] = useState(false);

  useEffect(() => {
    if (!active) {
      setAwakeActive(false);
      return;
    }

    let cancelled = false;

    if (Platform.OS === 'web') {
      let wakeLockSentinel: any = null;

      const requestWebWakeLock = async () => {
        try {
          const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
          if (!nav?.wakeLock?.request) return;
          wakeLockSentinel = await nav.wakeLock.request('screen');
          if (!cancelled) setAwakeActive(true);
          wakeLockSentinel.addEventListener?.('release', () => {
            if (!cancelled) setAwakeActive(false);
          });
        } catch {
          if (!cancelled) setAwakeActive(false);
        }
      };

      const onVisibilityChange = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !cancelled) {
          requestWebWakeLock();
        }
      };

      requestWebWakeLock();
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
      }

      return () => {
        cancelled = true;
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibilityChange);
        }
        try {
          wakeLockSentinel?.release?.();
        } catch {}
        setAwakeActive(false);
      };
    }

    // Native Android / iOS via expo-keep-awake
    let keepAwakeMod: typeof import('expo-keep-awake') | null = null;
    import('expo-keep-awake')
      .then((mod) => {
        if (cancelled) return;
        keepAwakeMod = mod;
        return mod.activateKeepAwakeAsync(tag).then(() => {
          if (!cancelled) setAwakeActive(true);
        });
      })
      .catch(() => {
        if (!cancelled) setAwakeActive(false);
      });

    return () => {
      cancelled = true;
      try {
        keepAwakeMod?.deactivateKeepAwake(tag);
      } catch {}
      setAwakeActive(false);
    };
  }, [active, tag]);

  return awakeActive;
}
