import type { Receipt, ReceiptField, ReceiptItem } from '@/types';
import { getDatabase } from './client';

interface ReceiptRow {
  id: string;
  source: Receipt['source'];
  status: Receipt['status'];
  merchant: string | null;
  card_id: string | null;
  category_id: string;
  total: number | null;
  currency: string;
  purchased_at: number;
  fiscal_id: string | null;
  tax_id: string | null;
  image_uri: string | null;
  ocr_json: string | null;
  parsed_json: string | null;
  edited_fields: string;
  note: string | null;
  created_at: number;
  updated_at: number;
}

interface ItemRow {
  id: string;
  receipt_id: string;
  position: number;
  raw_text: string | null;
  name: string;
  product_key: string;
  quantity: number;
  unit: ReceiptItem['unit'];
  unit_price: number | null;
  total: number;
  edited: number;
}

const parseFields = (json: string): ReceiptField[] => {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? (v.filter((x) => typeof x === 'string') as ReceiptField[]) : [];
  } catch {
    return [];
  }
};

const toReceipt = (r: ReceiptRow): Receipt => ({
  id: r.id,
  source: r.source,
  status: r.status,
  merchant: r.merchant,
  cardId: r.card_id,
  categoryId: r.category_id,
  total: r.total,
  currency: r.currency,
  purchasedAt: r.purchased_at,
  fiscalId: r.fiscal_id,
  taxId: r.tax_id,
  imageUri: r.image_uri,
  ocrJson: r.ocr_json,
  parsedJson: r.parsed_json,
  editedFields: parseFields(r.edited_fields),
  note: r.note,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toItem = (r: ItemRow): ReceiptItem => ({
  id: r.id,
  receiptId: r.receipt_id,
  position: r.position,
  rawText: r.raw_text,
  name: r.name,
  productKey: r.product_key,
  quantity: r.quantity,
  unit: r.unit,
  unitPrice: r.unit_price,
  total: r.total,
  edited: r.edited === 1,
});

const RECEIPT_SQL = `INSERT OR REPLACE INTO receipts (id, source, status, merchant, card_id, category_id, total, currency,
  purchased_at, fiscal_id, tax_id, image_uri, ocr_json, parsed_json, edited_fields, note, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const ITEM_SQL = `INSERT OR REPLACE INTO receipt_items (id, receipt_id, position, raw_text, name, product_key, quantity,
  unit, unit_price, total, edited) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const receiptParams = (r: Receipt) =>
  [
    r.id,
    r.source,
    r.status,
    r.merchant,
    r.cardId,
    r.categoryId,
    r.total,
    r.currency,
    r.purchasedAt,
    r.fiscalId,
    r.taxId,
    r.imageUri,
    r.ocrJson,
    r.parsedJson,
    JSON.stringify(r.editedFields),
    r.note,
    r.createdAt,
    r.updatedAt,
  ] as const;

const itemParams = (i: ReceiptItem) =>
  [
    i.id,
    i.receiptId,
    i.position,
    i.rawText,
    i.name,
    i.productKey,
    i.quantity,
    i.unit,
    i.unitPrice,
    i.total,
    i.edited ? 1 : 0,
  ] as const;

/** Shopping history. Receipts and their items are written together. */
export const receiptRepository = {
  async getAll(): Promise<{ receipts: Receipt[]; items: ReceiptItem[] }> {
    const db = await getDatabase();
    const [receipts, items] = await Promise.all([
      db.getAllAsync<ReceiptRow>('SELECT * FROM receipts ORDER BY purchased_at DESC'),
      db.getAllAsync<ItemRow>('SELECT * FROM receipt_items ORDER BY receipt_id, position'),
    ]);
    return { receipts: receipts.map(toReceipt), items: items.map(toItem) };
  },

  /** Saves a receipt and replaces its items. */
  async save(receipt: Receipt, items: ReceiptItem[]): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync(RECEIPT_SQL, ...receiptParams(receipt));
      await db.runAsync('DELETE FROM receipt_items WHERE receipt_id = ?', receipt.id);
      for (const item of items) await db.runAsync(ITEM_SQL, ...itemParams(item));
    });
  },

  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM receipt_items WHERE receipt_id = ?', id);
      await db.runAsync('DELETE FROM receipts WHERE id = ?', id);
    });
  },

  /** A deleted card keeps its receipts; they just lose the link. */
  async unlinkCard(cardId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('UPDATE receipts SET card_id = NULL WHERE card_id = ?', cardId);
  },

  async removeAll(): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM receipt_items');
      await db.runAsync('DELETE FROM receipts');
      await db.runAsync('DELETE FROM card_uses');
    });
  },

  async logCardUse(cardId: string, at: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('INSERT INTO card_uses (card_id, used_at) VALUES (?, ?)', cardId, at);
  },

  async getCardUses(): Promise<{ cardId: string; usedAt: number }[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ card_id: string; used_at: number }>(
      'SELECT card_id, used_at FROM card_uses ORDER BY used_at DESC',
    );
    return rows.map((r) => ({ cardId: r.card_id, usedAt: r.used_at }));
  },
};
