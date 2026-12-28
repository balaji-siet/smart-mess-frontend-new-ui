import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Activates Android FLAG_SECURE / iOS screen-capture prevention on sensitive screens.
 * Safely no-ops on web and non-native test environments.
 */
export function useSafeScreenCaptureGuard(tag: string, enabled: boolean = true): void {
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    let active = true;
    let prevent: ((key?: string) => Promise<void>) | null = null;
    let allow: ((key?: string) => Promise<void>) | null = null;

    try {
      // Dynamic require keeps Node/unit tests clean when native module is absent
      const ScreenCapture = require('expo-screen-capture');
      if (ScreenCapture?.preventScreenCaptureAsync && ScreenCapture?.allowScreenCaptureAsync) {
        prevent = ScreenCapture.preventScreenCaptureAsync;
        allow = ScreenCapture.allowScreenCaptureAsync;
        prevent?.(tag).catch?.(() => {});
      }
    } catch {
      // Safe no-op when module is unavailable (e.g. unit tests)
    }

    return () => {
      if (active && allow) {
        allow(tag).catch?.(() => {});
      }
      active = false;
    };
  }, [tag, enabled]);
}
