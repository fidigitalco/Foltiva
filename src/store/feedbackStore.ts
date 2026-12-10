import { create } from 'zustand';

import { settingsRepository } from '@/database/settingsRepository';
import type { PromptState } from '@/feedback/rules';

interface FeedbackState extends PromptState {
  hydrate: (values: Partial<Record<string, string>>) => void;
  recordPresent: () => void;
  answer: () => void;
  dismiss: () => void;
}

const persist = (key: Parameters<typeof settingsRepository.set>[0], value: string) => {
  settingsRepository.set(key, value).catch(() => undefined);
};

const int = (v: string | undefined): number | null => {
  const n = v ? Number.parseInt(v, 10) : Number.NaN;
  return Number.isFinite(n) ? n : null;
};

/** Local-only counters that decide when to ask for feedback. Never leaves the device. */
export const useFeedbackStore = create<FeedbackState>((set, get) => ({
  presentCount: 0,
  firstLaunchAt: null,
  answered: false,
  dismissedAt: null,

  hydrate: (values) => {
    let firstLaunchAt = int(values.firstLaunchAt);
    if (firstLaunchAt === null) {
      firstLaunchAt = Date.now();
      persist('firstLaunchAt', String(firstLaunchAt));
    }
    set({
      firstLaunchAt,
      presentCount: int(values.presentCount) ?? 0,
      answered: values.feedbackAnswered === 'true',
      dismissedAt: int(values.feedbackDismissedAt),
    });
  },

  recordPresent: () => {
    const presentCount = get().presentCount + 1;
    set({ presentCount });
    persist('presentCount', String(presentCount));
  },

  answer: () => {
    set({ answered: true });
    persist('feedbackAnswered', 'true');
  },

  dismiss: () => {
    const dismissedAt = Date.now();
    set({ dismissedAt });
    persist('feedbackDismissedAt', String(dismissedAt));
  },
}));
