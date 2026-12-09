import type { SQLiteDatabase } from 'expo-sqlite';

import { FORMAT_BY_ID, isBarcodeFormat } from '@/constants/barcodeFormats';
import { isCategoryIconName } from '@/constants/categories';
import { DEFAULT_CARD_DESIGN, isCardDesign } from '@/entitlements/plans';
import type { Card } from '@/types';
import { getDatabase } from './client';

interface CardRow {
  id: string;
  name: string;
  barcode_value: string | null;
  barcode_format: string | null;
  qr_content: string | null;
  category_id: string;
  color: string;
  design: string | null;
  icon: string | null;
  balance: number | null;
  balance_unit: string | null;
  image_uri: string | null;
  logo_uri: string | null;
  description: string | null;
  notes: string | null;
  is_favorite: number;
  is_demo: number;
  created_at: number;
  updated_at: number;
  last_used_at: number | null;
}

const toCard = (row: CardRow): Card => {
  const format = isBarcodeFormat(row.barcode_format) ? row.barcode_format : null;
  return {
    id: row.id,
    name: row.name,
    barcodeValue: row.barcode_value ?? row.qr_content,
    barcodeFormat: format,
    categoryId: row.category_id,
    color: row.color,
    design: isCardDesign(row.design) ? row.design : DEFAULT_CARD_DESIGN,
    icon: isCategoryIconName(row.icon) ? row.icon : null,
    balance: typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : null,
    balanceUnit: row.balance_unit,
    imageUri: row.image_uri,
    logoUri: row.logo_uri,
    description: row.description,
    notes: row.notes,
    isFavorite: row.is_favorite === 1,
    isDemo: row.is_demo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastUsedAt: row.last_used_at,
  };
};

const params = (card: Card) => {
  const isMatrix = card.barcodeFormat ? FORMAT_BY_ID[card.barcodeFormat].kind === 'matrix' : false;
  return [
    card.id,
    card.name,
    card.barcodeValue,
    card.barcodeFormat,
    // QR/matrix payloads are also mirrored into qr_content for clarity in exports and debugging.
    isMatrix ? card.barcodeValue : null,
    card.categoryId,
    card.color,
    card.design,
    card.icon,
    card.balance,
    card.balanceUnit,
    card.imageUri,
    card.logoUri,
    card.description,
    card.notes,
    card.isFavorite ? 1 : 0,
    card.isDemo ? 1 : 0,
    card.createdAt,
    card.updatedAt,
    card.lastUsedAt,
  ] as const;
};

const UPSERT_SQL = `INSERT OR REPLACE INTO cards
  (id, name, barcode_value, barcode_format, qr_content, category_id, color, design, icon, balance, balance_unit,
   image_uri, logo_uri, description, notes, is_favorite, is_demo, created_at, updated_at, last_used_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export const cardRepository = {
  async getAll(): Promise<Card[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CardRow>('SELECT * FROM cards ORDER BY created_at DESC');
    return rows.map(toCard);
  },

  async upsert(card: Card, db?: SQLiteDatabase): Promise<void> {
    const conn = db ?? (await getDatabase());
    await conn.runAsync(UPSERT_SQL, ...params(card));
  },

  async upsertMany(cards: Card[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (const card of cards) {
        await db.runAsync(UPSERT_SQL, ...params(card));
      }
    });
  },

  async setFavorite(id: string, isFavorite: boolean, updatedAt: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'UPDATE cards SET is_favorite = ?, updated_at = ? WHERE id = ?',
      isFavorite ? 1 : 0,
      updatedAt,
      id,
    );
  },

  async markUsed(id: string, at: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('UPDATE cards SET last_used_at = ? WHERE id = ?', at, id);
  },

  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM cards WHERE id = ?', id);
  },

  async removeAll(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM cards');
  },

  async removeDemo(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM cards WHERE is_demo = 1');
  },

  async reassignCategory(fromId: string, toId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'UPDATE cards SET category_id = ?, updated_at = ? WHERE category_id = ?',
      toId,
      Date.now(),
      fromId,
    );
  },
};
