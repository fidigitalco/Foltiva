import * as Brightness from 'expo-brightness';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Raises screen brightness to max while mounted and restores the previous level on unmount
 * (or when the app goes to background). Silently no-ops where unsupported.
 */
export const useBrightnessBoost = (active = true) => {
  useEffect(() => {
    if (!active) return undefined;
    let previous: number | null = null;
    let cancelled = false;
    let boosted = false;

    const boost = async () => {
      try {
        if (!(await Brightness.isAvailableAsync())) return;
        if (previous === null) previous = await Brightness.getBrightnessAsync();
        if (cancelled) return;
        await Brightness.setBrightnessAsync(1);
        boosted = true;
      } catch {
        // Unsupported (e.g. simulator/web) — nothing to do.
      }
    };

    const restore = async () => {
      if (!boosted) return;
      boosted = false;
      try {
        if (Platform.OS === 'android') {
          // Hand control back to the system's (possibly automatic) brightness.
          await Brightness.restoreSystemBrightnessAsync();
        } else if (previous !== null) {
          await Brightness.setBrightnessAsync(previous);
        }
      } catch {
        // ignore
      }
    };

    boost();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') boost();
      else restore();
    });

    return () => {
      cancelled = true;
      sub.remove();
      restore();
    };
  }, [active]);
};
