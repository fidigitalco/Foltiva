import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { isBarcodeFormat } from '@/constants/barcodeFormats';
import { isCategoryIconName } from '@/constants/categories';
import { DEFAULT_CARD_DESIGN, isCardDesign } from '@/entitlements/plans';
import type { BackupFile, BalanceEntry, Card, Category } from '@/types';
import { isHexColor } from '@/utils/color';
import { readImageBase64, writeImageBase64 } from './imageService';

/** Backups larger than this are rejected before parsing, to keep memory use bounded. */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const BACKUP_PREFIX = 'foltiva-backup-';

export class BackupError extends Error {
  constructor(public readonly code: 'invalid' | 'sharing' | 'io' | 'tooLarge') {
    super(code);
  }
}

export const buildBackup = async (
  cards: Card[],
  categories: Category[],
  balanceHistory: BalanceEntry[] = [],
): Promise<BackupFile> => ({
  app: 'foltiva',
  version: 1,
  exportedAt: new Date().toISOString(),
  categories: categories.filter((c) => c.isCustom),
  cards: await Promise.all(
    cards.map(async (card) => ({
      ...card,
      imageData: await readImageBase64(card.imageUri),
      logoData: await readImageBase64(card.logoUri),
    })),
  ),
  balanceHistory,
});

/**
 * Removes temporary backup files from the app cache. The exported JSON is not encrypted,
 * so Foltiva keeps its own copy only for as long as the share sheet needs it.
 */
export const clearTemporaryBackups = (): void => {
  try {
    for (const entry of Paths.cache.list()) {
      if (entry instanceof File && entry.name.startsWith(BACKUP_PREFIX)) entry.delete();
    }
  } catch {
    // Best effort; not supported on every platform.
  }
};

/**
 * Writes the backup to a temporary file, opens the system share sheet, then deletes the temporary
 * copy. Nothing is uploaded by Foltiva: the user decides where the file goes (Files, AirDrop, e-mail…).
 */
export const exportBackup = async (
  cards: Card[],
  categories: Category[],
  balanceHistory: BalanceEntry[] = [],
): Promise<void> => {
  if (!(await Sharing.isAvailableAsync())) throw new BackupError('sharing');
  const backup = await buildBackup(cards, categories, balanceHistory);
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `${BACKUP_PREFIX}${stamp}.json`);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(backup, null, 2));
  } catch {
    throw new BackupError('io');
  }
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Foltiva backup',
    });
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {
      // Swept again on next launch by clearTemporaryBackups().
    }
  }
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export interface ParsedBackup {
  cards: Card[];
  categories: Category[];
  balanceHistory: BalanceEntry[];
  /** Raw image payloads keyed by card id, materialised only after the user confirms. */
  images: Record<string, { image?: string | null; logo?: string | null }>;
}

/** Strictly validates an untrusted backup file and maps it to app models. */
export const parseBackup = (text: string): ParsedBackup => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('invalid');
  }
  if (!json || typeof json !== 'object') throw new BackupError('invalid');
  const data = json as Partial<BackupFile>;
  if ((data.app !== 'foltiva' && data.app !== 'kardly') || !Array.isArray(data.cards)) {
    throw new BackupError('invalid');
  }

  const now = Date.now();
  const categories: Category[] = (Array.isArray(data.categories) ? data.categories : [])
    .filter((c): c is Category => !!c && typeof c === 'object' && !!str(c.id) && !!str(c.name))
    .map((c, i) => ({
      id: c.id,
      key: null,
      name: c.name.slice(0, 40),
      icon: isCategoryIconName(c.icon) ? c.icon : 'tag',
      color: isHexColor(c.color) ? c.color : '#64748B',
      isCustom: true,
      sortOrder: num(c.sortOrder, 100 + i),
      createdAt: num(c.createdAt, now),
    }));

  const images: ParsedBackup['images'] = {};
  const cards: Card[] = [];
  for (const raw of data.cards as unknown[]) {
    if (!raw || typeof raw !== 'object') continue;
    const c = raw as Record<string, unknown>;
    const id = str(c.id);
    const name = str(c.name);
    if (!id || !name) continue;
    const format = isBarcodeFormat(c.barcodeFormat) ? c.barcodeFormat : null;
    const value = str(c.barcodeValue);
    cards.push({
      id,
      name: name.slice(0, 60),
      barcodeFormat: value ? format : null,
      barcodeValue: format ? value : null,
      categoryId: str(c.categoryId) ?? 'cat_other',
      color: isHexColor(c.color) ? c.color : '#10B981',
      design: isCardDesign(c.design) ? c.design : DEFAULT_CARD_DESIGN,
      icon: isCategoryIconName(c.icon) ? c.icon : null,
      balance: typeof c.balance === 'number' && Number.isFinite(c.balance) ? c.balance : null,
      balanceUnit: str(c.balanceUnit)?.slice(0, 16) ?? null,
      imageUri: null,
      logoUri: null,
      description: str(c.description),
      notes: str(c.notes),
      isFavorite: c.isFavorite === true,
      isDemo: c.isDemo === true,
      createdAt: num(c.createdAt, now),
      updatedAt: num(c.updatedAt, now),
      lastUsedAt: typeof c.lastUsedAt === 'number' ? c.lastUsedAt : null,
    });
    images[id] = { image: str(c.imageData), logo: str(c.logoData) };
  }

  const cardIds = new Set(cards.map((c) => c.id));
  const balanceHistory: BalanceEntry[] = [];
  for (const raw of Array.isArray(data.balanceHistory) ? (data.balanceHistory as unknown[]) : []) {
    if (!raw || typeof raw !== 'object') continue;
    const e = raw as Record<string, unknown>;
    const id = str(e.id);
    const cardId = str(e.cardId);
    if (!id || !cardId || !cardIds.has(cardId)) continue;
    if (typeof e.amount !== 'number' || !Number.isFinite(e.amount)) continue;
    balanceHistory.push({ id, cardId, amount: e.amount, recordedAt: num(e.recordedAt, now) });
  }
  return { cards, categories, balanceHistory, images };
};

export const pickBackupFile = async (): Promise<ParsedBackup | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  if (typeof asset.size === 'number' && asset.size > MAX_BACKUP_BYTES) throw new BackupError('tooLarge');
  let text: string;
  if (asset.file) {
    // Web: the picker hands us the browser File directly (expo-file-system is native-only).
    text = await asset.file.text();
  } else {
    const picked = new File(asset.uri);
    try {
      text = await picked.text();
    } catch {
      throw new BackupError('io');
    } finally {
      // The picker copied the file into our cache; don't keep a plaintext duplicate around.
      try {
        if (picked.exists && picked.uri.startsWith(Paths.cache.uri)) picked.delete();
      } catch {
        // ignore
      }
    }
  }
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError('tooLarge');
  return parseBackup(text);
};

/** Restores image payloads to disk and returns cards pointing at the new files. */
export const materializeImages = (parsed: ParsedBackup): Card[] =>
  parsed.cards.map((card) => {
    const img = parsed.images[card.id];
    return {
      ...card,
      imageUri: writeImageBase64(img?.image),
      logoUri: writeImageBase64(img?.logo),
    };
  });
