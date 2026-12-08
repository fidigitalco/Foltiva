import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { isBarcodeFormat } from '@/constants/barcodeFormats';
import type { BackupFile, Card, Category } from '@/types';
import { isHexColor } from '@/utils/color';
import { readImageBase64, writeImageBase64 } from './imageService';

export class BackupError extends Error {
  constructor(public readonly code: 'invalid' | 'sharing' | 'io') {
    super(code);
  }
}

export const buildBackup = async (cards: Card[], categories: Category[]): Promise<BackupFile> => ({
  app: 'kardly',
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
});

/** Writes the backup to a local file and opens the system share sheet. Nothing is uploaded by Kardly. */
export const exportBackup = async (cards: Card[], categories: Category[]): Promise<void> => {
  if (!(await Sharing.isAvailableAsync())) throw new BackupError('sharing');
  const backup = await buildBackup(cards, categories);
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `kardly-backup-${stamp}.json`);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(backup, null, 2));
  } catch {
    throw new BackupError('io');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Kardly backup',
  });
};

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export interface ParsedBackup {
  cards: Card[];
  categories: Category[];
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
  if (data.app !== 'kardly' || !Array.isArray(data.cards)) throw new BackupError('invalid');

  const now = Date.now();
  const categories: Category[] = (Array.isArray(data.categories) ? data.categories : [])
    .filter((c): c is Category => !!c && typeof c === 'object' && !!str(c.id) && !!str(c.name))
    .map((c, i) => ({
      id: c.id,
      key: null,
      name: c.name.slice(0, 40),
      icon: str(c.icon) ? c.icon : 'tag',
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
  return { cards, categories, images };
};

export const pickBackupFile = async (): Promise<ParsedBackup | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  let text: string;
  try {
    text = await new File(result.assets[0].uri).text();
  } catch {
    throw new BackupError('io');
  }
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
