import { useCallback } from 'react';

import { translate, type Params, type Translate, type TranslationKey } from '@/i18n';
import { useSettingsStore } from '@/store/settingsStore';

export const useT = (): Translate => {
  const language = useSettingsStore((s) => s.language);
  return useCallback((key: TranslationKey, params?: Params) => translate(language, key, params), [language]);
};
