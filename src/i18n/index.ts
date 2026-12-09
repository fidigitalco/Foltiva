import { getLocales } from 'expo-localization';

import type { Category, Language } from '@/types';
import { ar } from './ar';
import { az } from './az';
import { de } from './de';
import { en, type Dictionary, type TranslationKey } from './en';
import { es } from './es';
import { fr } from './fr';
import { ka } from './ka';
import { kk } from './kk';
import { ru } from './ru';
import { tr } from './tr';
import { uk } from './uk';

export type { TranslationKey } from './en';

const dictionaries: Record<Language, Dictionary> = { en, az, tr, ru, uk, de, fr, es, ar, ka, kk };

export const LANGUAGES: { id: Language; label: string; native: string; locale: string }[] = [
  { id: 'en', label: 'English', native: 'English', locale: 'en-US' },
  { id: 'az', label: 'Azerbaijani', native: 'Azərbaycanca', locale: 'az-AZ' },
  { id: 'tr', label: 'Turkish', native: 'Türkçe', locale: 'tr-TR' },
  { id: 'ru', label: 'Russian', native: 'Русский', locale: 'ru-RU' },
  { id: 'uk', label: 'Ukrainian', native: 'Українська', locale: 'uk-UA' },
  { id: 'de', label: 'German', native: 'Deutsch', locale: 'de-DE' },
  { id: 'fr', label: 'French', native: 'Français', locale: 'fr-FR' },
  { id: 'es', label: 'Spanish', native: 'Español', locale: 'es-ES' },
  { id: 'ar', label: 'Arabic', native: 'العربية', locale: 'ar' },
  { id: 'ka', label: 'Georgian', native: 'ქართული', locale: 'ka-GE' },
  { id: 'kk', label: 'Kazakh', native: 'Қазақша', locale: 'kk-KZ' },
];

export const isLanguage = (value: unknown): value is Language => LANGUAGES.some((l) => l.id === value);

export const detectDeviceLanguage = (): Language => {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return isLanguage(code) ? code : 'en';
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

export const localeTag = (language: Language) => LANGUAGES.find((l) => l.id === language)?.locale ?? 'en-US';
