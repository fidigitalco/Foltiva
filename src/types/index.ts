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

/** Where a purchase record came from. */
export type ReceiptSource = 'receipt' | 'manual' | 'afterUse';

/**
 * 'needsReview' until the user confirms it. Values read by OCR are never shown as confirmed
 * before that.
 */
export type ReceiptStatus = 'needsReview' | 'confirmed';

export type ReceiptField = 'merchant' | 'total' | 'purchasedAt' | 'categoryId' | 'cardId';

/** One purchase: a scanned receipt (photo + raw OCR + corrections) or a manually entered spend. */
export interface Receipt {
  id: string;
  source: ReceiptSource;
  status: ReceiptStatus;
  merchant: string | null;
  /** The wallet card of this store, when linked. */
  cardId: string | null;
  categoryId: string;
  total: number | null;
  currency: string;
  purchasedAt: number;
  /** e-kassa fiscal id: the same receipt can't be saved twice. */
  fiscalId: string | null;
  taxId: string | null;
  /** The receipt photo, kept on device. */
  imageUri: string | null;
  /** Raw OCR lines and codes as read, never changed. */
  ocrJson: string | null;
  /** The first automatic reading, never changed (so corrections can be told apart). */
  parsedJson: string | null;
  /** Fields the user corrected. */
  editedFields: ReceiptField[];
  note: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ReceiptItem {
  id: string;
  receiptId: string;
  position: number;
  /** The printed row(s) the item was read from; null for items the user added. */
  rawText: string | null;
  name: string;
  /** Groups the same product across receipts and stores. */
  productKey: string;
  quantity: number;
  unit: 'pcs' | 'kg' | 'g' | 'l' | 'ml' | 'm' | 'pack' | 'box' | null;
  unitPrice: number | null;
  total: number;
  /** True when the user changed this item. */
  edited: boolean;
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

/** A shopping trip: planned at home, ticked off in the store, closed with its receipt. */
export interface ShoppingList {
  id: string;
  /** The loyalty card of the store, offered at checkout. */
  cardId: string | null;
  /** Store name for price lookups (the card name, or typed). */
  merchant: string | null;
  /** planning → shopping (in the store) → done. */
  status: 'planning' | 'shopping' | 'done';
  receiptId: string | null;
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
}

export interface ShoppingItem {
  id: string;
  listId: string;
  position: number;
  name: string;
  productKey: string | null;
  quantity: number;
  checked: boolean;
  /** Price per unit expected when the trip started (kept so the comparison shows the plan). */
  plannedPrice: number | null;
}
