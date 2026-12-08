import { activateKeepAwakeAsync, deactivateKeepAwake, isAvailableAsync } from 'expo-keep-awake';
import { useEffect } from 'react';

/**
 * Keeps the display awake while mounted. Unlike `useKeepAwake`, this tolerates platforms
 * where the wake lock is unavailable or still activating when the screen unmounts.
 */
export const useKeepScreenOn = (tag: string) => {
  useEffect(() => {
    let active = false;
    let cancelled = false;
    (async () => {
      try {
        if (!(await isAvailableAsync()) || cancelled) return;
        await activateKeepAwakeAsync(tag);
        active = true;
        if (cancelled) await deactivateKeepAwake(tag);
      } catch {
        // Not supported here — nothing to keep awake.
      }
    })();
    return () => {
      cancelled = true;
      if (active) deactivateKeepAwake(tag).catch(() => undefined);
    };
  }, [tag]);
};
