import type { ShoppingItem, ShoppingList } from '@/types';
import { getDatabase } from './client';

interface ListRow {
  id: string;
  card_id: string | null;
  merchant: string | null;
  status: ShoppingList['status'];
  receipt_id: string | null;
  created_at: number;
  started_at: number | null;
  completed_at: number | null;
}

interface ItemRow {
  id: string;
  list_id: string;
  position: number;
  name: string;
  product_key: string | null;
  quantity: number;
  checked: number;
  planned_price: number | null;
}

const toList = (r: ListRow): ShoppingList => ({
  id: r.id,
  cardId: r.card_id,
  merchant: r.merchant,
  status: r.status,
  receiptId: r.receipt_id,
  createdAt: r.created_at,
  startedAt: r.started_at,
  completedAt: r.completed_at,
});

const toItem = (r: ItemRow): ShoppingItem => ({
  id: r.id,
  listId: r.list_id,
  position: r.position,
  name: r.name,
  productKey: r.product_key,
  quantity: r.quantity,
  checked: r.checked === 1,
  plannedPrice: r.planned_price,
});

/** Shopping lists and their items, kept only in the on-device database. */
export const shoppingRepository = {
  async getAll(): Promise<{ lists: ShoppingList[]; items: ShoppingItem[] }> {
    const db = await getDatabase();
    const [lists, items] = await Promise.all([
      db.getAllAsync<ListRow>('SELECT * FROM shopping_lists ORDER BY created_at DESC'),
      db.getAllAsync<ItemRow>('SELECT * FROM shopping_items ORDER BY list_id, position'),
    ]);
    return { lists: lists.map(toList), items: items.map(toItem) };
  },

  async saveList(l: ShoppingList): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT OR REPLACE INTO shopping_lists (id, card_id, merchant, status, receipt_id, created_at, started_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      l.id,
      l.cardId,
      l.merchant,
      l.status,
      l.receiptId,
      l.createdAt,
      l.startedAt,
      l.completedAt,
    );
  },

  async saveItem(i: ShoppingItem): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT OR REPLACE INTO shopping_items (id, list_id, position, name, product_key, quantity, checked, planned_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      i.id,
      i.listId,
      i.position,
      i.name,
      i.productKey,
      i.quantity,
      i.checked ? 1 : 0,
      i.plannedPrice,
    );
  },

  async removeItem(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM shopping_items WHERE id = ?', id);
  },

  async removeList(id: string): Promise<void> {
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM shopping_items WHERE list_id = ?', id);
      await db.runAsync('DELETE FROM shopping_lists WHERE id = ?', id);
    });
  },

  async removeAll(): Promise<void> {
    const db = await getDatabase();
    await db.execAsync('DELETE FROM shopping_items; DELETE FROM shopping_lists;');
  },
};
