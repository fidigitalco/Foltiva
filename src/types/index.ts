import type { CardDesign } from '@/entitlements/plans';

export type { CardDesign } from '@/entitlements/plans';

export type BarcodeFormat =
  | 'qr'
  | 'ean13'
  | 'ean8'
  | 'upc_a'
  | 'upc_e'
  | 'code128'
  | 'code39'
  | 'code93'
  | 'itf14'
  | 'itf'
  | 'codabar'
  | 'pdf417'
  | 'aztec'
  | 'datamatrix';

export type BarcodeKind = 'linear' | 'matrix';

export interface Card {
  id: string;
  name: string;
  /** Barcode payload. For QR / matrix codes this is the encoded content. Null when the card has no code. */
  barcodeValue: string | null;
  barcodeFormat: BarcodeFormat | null;
  categoryId: string;
  color: string;
  /** Visual style of the card face. Non-classic designs are Pro to *choose*, but always render once saved. */
  design: CardDesign;
  /** Pro: an icon shown on the card face instead of the monogram. Null = monogram. */
  icon: CategoryIconName | null;
  /** Pro: current balance (points, money, visits…). Null when the card doesn't track one. */
  balance: number | null;
  /** Free-text unit shown after the balance, e.g. "₼", "points", "bonus". */
  balanceUnit: string | null;
  imageUri: string | null;
  logoUri: string | null;
  description: string | null;
  notes: string | null;
  isFavorite: boolean;
  isDemo: boolean;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number | null;
}

export type CardDraft = Omit<Card, 'id' | 'createdAt' | 'updatedAt' | 'lastUsedAt' | 'isDemo'> & {
  isDemo?: boolean;
};

export interface Category {
  id: string;
  /** Built-in categories are translated via `key`; custom ones use `name`. */
  key: string | null;
  name: string;
  icon: CategoryIconName;
  color: string;
  isCustom: boolean;
  sortOrder: number;
  createdAt: number;
}

export type CategoryIconName =
  | 'shopping-bag'
  | 'shopping-cart'
  | 'coffee'
  | 'shirt'
  | 'sparkles'
  | 'pill'
  | 'dumbbell'
  | 'plane'
  | 'ticket'
  | 'tag'
  | 'heart'
  | 'book'
  | 'car'
  | 'gift'
  | 'star'
  | 'briefcase'
  // Pro icons
  | 'utensils'
  | 'pizza'
  | 'wine'
  | 'fuel'
  | 'train'
  | 'bike'
  | 'bed'
  | 'film'
  | 'music'
  | 'gamepad'
  | 'graduation-cap'
  | 'stethoscope'
  | 'baby'
  | 'paw-print'
  | 'scissors'
  | 'wrench'
  | 'smartphone'
  | 'house'
  | 'leaf'
  | 'flower'
  | 'gem'
  | 'crown'
  | 'store'
  | 'landmark'
  | 'credit-card'
  | 'percent'
  | 'cake'
  | 'trophy';

export type ThemePreference = 'system' | 'light' | 'dark';
export type Language = 'en' | 'az' | 'tr' | 'ru' | 'uk' | 'de' | 'fr' | 'es' | 'ar' | 'ka' | 'kk';

export type SortMode = 'recent' | 'alphabetical';

export type AddMethod = 'scan' | 'photo' | 'manual';

/** One recorded balance of a card (Pro balance history). */
export interface BalanceEntry {
  id: string;
  cardId: string;
  amount: number;
  recordedAt: number;
}

export interface BackupFile {
  /** Backups made before the rename to Foltiva carry 'kardly'; both are accepted on import. */
  app: 'foltiva' | 'kardly';
  version: 1;
  exportedAt: string;
  cards: (Card & { imageData?: string | null; logoData?: string | null })[];
  categories: Category[];
  /** Optional: absent in older backups. */
  balanceHistory?: BalanceEntry[];
}
