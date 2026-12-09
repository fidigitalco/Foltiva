import type { BalanceEntry } from '@/types';
import { getDatabase } from './client';

interface BalanceRow {
  id: string;
  card_id: string;
  amount: number;
  recorded_at: number;
}

const toEntry = (row: BalanceRow): BalanceEntry => ({
  id: row.id,
  cardId: row.card_id,
  amount: row.amount,
  recordedAt: row.recorded_at,
});

/** Balance history (Pro). Rows are kept per card, newest first when read. */
export const balanceRepository = {
  async getAll(): Promise<BalanceEntry[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<BalanceRow>('SELECT * FROM balance_history ORDER BY recorded_at DESC');
    return rows.map(toEntry);
  },

  async insert(entry: BalanceEntry): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      'INSERT OR REPLACE INTO balance_history (id, card_id, amount, recorded_at) VALUES (?, ?, ?, ?)',
      entry.id,
      entry.cardId,
      entry.amount,
      entry.recordedAt,
    );
  },

  async insertMany(entries: BalanceEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const db = await getDatabase();
    await db.withTransactionAsync(async () => {
      for (const e of entries) {
        await db.runAsync(
          'INSERT OR REPLACE INTO balance_history (id, card_id, amount, recorded_at) VALUES (?, ?, ?, ?)',
          e.id,
          e.cardId,
          e.amount,
          e.recordedAt,
        );
      }
    });
  },

  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM balance_history WHERE id = ?', id);
  },

  async removeForCard(cardId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM balance_history WHERE card_id = ?', cardId);
  },

  async removeAll(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM balance_history');
  },
};
