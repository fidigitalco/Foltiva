import type { SQLiteDatabase } from 'expo-sqlite';

import { builtInCategoryRows } from '@/constants/categories';

const MIGRATIONS: ((db: SQLiteDatabase) => Promise<void>)[] = [
  // v1 — initial schema
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        key TEXT,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_custom INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cards (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        barcode_value TEXT,
        barcode_format TEXT,
        qr_content TEXT,
        category_id TEXT NOT NULL,
        color TEXT NOT NULL,
        image_uri TEXT,
        logo_uri TEXT,
        description TEXT,
        notes TEXT,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        last_used_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_cards_category ON cards(category_id);
      CREATE INDEX IF NOT EXISTS idx_cards_created ON cards(created_at);
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    const now = Date.now();
    for (const c of builtInCategoryRows(now)) {
      await db.runAsync(
        'INSERT OR IGNORE INTO categories (id, key, name, icon, color, is_custom, sort_order, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
        c.id,
        c.key,
        c.name,
        c.icon,
        c.color,
        c.sortOrder,
        c.createdAt,
      );
    }
  },
  // v2 — card designs (Pro). Existing cards keep the classic look.
  async (db) => {
    await db.execAsync("ALTER TABLE cards ADD COLUMN design TEXT NOT NULL DEFAULT 'classic';");
  },
  // v3 — card icons and balance tracking with history (Pro).
  async (db) => {
    await db.execAsync(`
      ALTER TABLE cards ADD COLUMN icon TEXT;
      ALTER TABLE cards ADD COLUMN balance REAL;
      ALTER TABLE cards ADD COLUMN balance_unit TEXT;
      CREATE TABLE IF NOT EXISTS balance_history (
        id TEXT PRIMARY KEY NOT NULL,
        card_id TEXT NOT NULL,
        amount REAL NOT NULL,
        recorded_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_balance_card ON balance_history(card_id, recorded_at);
    `);
  },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Forward-only migrations tracked with SQLite's `user_version` pragma. */
export const runMigrations = async (db: SQLiteDatabase): Promise<void> => {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;
  while (current < MIGRATIONS.length) {
    const migrate = MIGRATIONS[current]!;
    await db.withTransactionAsync(async () => {
      await migrate(db);
    });
    current += 1;
    await db.execAsync(`PRAGMA user_version = ${current}`);
  }
};
