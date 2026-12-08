import { create } from 'zustand';

import { settingsRepository } from '@/database/settingsRepository';
import { detectDeviceLanguage } from '@/i18n';
import { setHapticsEnabled } from '@/services/hapticsService';
import type { Language, SortMode, ThemePreference } from '@/types';

interface SettingsState {
  theme: ThemePreference;
  language: Language;
  haptics: boolean;
  sort: SortMode;
  /** Show linear barcodes rotated 90° in checkout mode (wider bars). */
  presentRotated: boolean;
  hydrated: boolean;
  hydrate: (values: Partial<Record<string, string>>) => void;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: Language) => void;
  setHaptics: (enabled: boolean) => void;
  setSort: (sort: SortMode) => void;
  setPresentRotated: (rotated: boolean) => void;
}

const persist = (key: Parameters<typeof settingsRepository.set>[0], value: string) => {
  settingsRepository.set(key, value).catch(() => undefined);
};

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: 'dark',
  language: 'en',
  haptics: true,
  sort: 'recent',
  presentRotated: false,
  hydrated: false,

  hydrate: (values) => {
    const theme =
      values.theme === 'light' || values.theme === 'system' || values.theme === 'dark' ? values.theme : 'dark';
    const language =
      values.language === 'en' || values.language === 'az' || values.language === 'tr'
        ? values.language
        : detectDeviceLanguage();
    const haptics = values.haptics !== 'false';
    const sort = values.sort === 'alphabetical' ? 'alphabetical' : 'recent';
    setHapticsEnabled(haptics);
    const presentRotated = values.presentRotated === 'true';
    set({ theme, language, haptics, sort, presentRotated, hydrated: true });
  },

  setTheme: (theme) => {
    set({ theme });
    persist('theme', theme);
  },
  setLanguage: (language) => {
    set({ language });
    persist('language', language);
  },
  setHaptics: (enabled) => {
    setHapticsEnabled(enabled);
    set({ haptics: enabled });
    persist('haptics', String(enabled));
  },
  setSort: (sort) => {
    set({ sort });
    persist('sort', sort);
  },
  setPresentRotated: (presentRotated) => {
    set({ presentRotated });
    persist('presentRotated', String(presentRotated));
  },
}));
