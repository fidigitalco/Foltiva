import { getLocales } from 'expo-localization';

import type { Category, Language } from '@/types';
import { az } from './az';
import { en, type Dictionary, type TranslationKey } from './en';
import { tr } from './tr';

export type { TranslationKey } from './en';

const dictionaries: Record<Language, Dictionary> = { en, az, tr };

export const LANGUAGES: { id: Language; label: string; native: string }[] = [
  { id: 'en', label: 'English', native: 'English' },
  { id: 'az', label: 'Azerbaijani', native: 'Azərbaycanca' },
  { id: 'tr', label: 'Turkish', native: 'Türkçe' },
];

export const detectDeviceLanguage = (): Language => {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return code === 'az' || code === 'tr' ? code : 'en';
};

export type Params = Record<string, string | number>;
export type Translate = (key: TranslationKey, params?: Params) => string;

export const translate = (language: Language, key: TranslationKey, params?: Params): string => {
  const template = dictionaries[language][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
};

export const plural = (t: Translate, base: 'wallet.cardCount' | 'categories.count', n: number) =>
  t(n === 1 ? (`${base}.one` as TranslationKey) : (`${base}.other` as TranslationKey), { n });

export const categoryLabel = (t: Translate, category: Category | undefined): string => {
  if (!category) return t('cat.other');
  if (category.key) return t(`cat.${category.key}` as TranslationKey);
  return category.name;
};

export const localeTag = (language: Language) => ({ en: 'en-US', az: 'az-AZ', tr: 'tr-TR' })[language];
