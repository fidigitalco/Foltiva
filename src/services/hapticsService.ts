import * as Haptics from 'expo-haptics';

let enabled = true;

export const setHapticsEnabled = (value: boolean) => {
  enabled = value;
};

/** Haptics are best-effort: never let an unsupported device (sync throw or rejection) break an action. */
const safe = (fn: () => Promise<void>) => {
  if (!enabled) return;
  try {
    fn().catch(() => undefined);
  } catch {
    // unsupported on this platform
  }
};

export const haptics = {
  selection: () => safe(() => Haptics.selectionAsync()),
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
