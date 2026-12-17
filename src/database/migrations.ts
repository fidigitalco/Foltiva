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
  // v4 — shopping history: receipts (with their photo, raw OCR and the user's corrections),
  // receipt items, and a log of when each card was shown.
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS receipts (
        id TEXT PRIMARY KEY NOT NULL,
        source TEXT NOT NULL,
        status TEXT NOT NULL,
        merchant TEXT,
        card_id TEXT,
        category_id TEXT NOT NULL,
        total REAL,
        currency TEXT NOT NULL,
        purchased_at INTEGER NOT NULL,
        fiscal_id TEXT,
        tax_id TEXT,
        image_uri TEXT,
        ocr_json TEXT,
        parsed_json TEXT,
        edited_fields TEXT NOT NULL DEFAULT '[]',
        note TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_receipts_date ON receipts(purchased_at);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_fiscal ON receipts(fiscal_id) WHERE fiscal_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_receipts_card ON receipts(card_id);
      CREATE TABLE IF NOT EXISTS receipt_items (
        id TEXT PRIMARY KEY NOT NULL,
        receipt_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        raw_text TEXT,
        name TEXT NOT NULL,
        product_key TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit TEXT,
        unit_price REAL,
        total REAL NOT NULL,
        edited INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_items_receipt ON receipt_items(receipt_id, position);
      CREATE INDEX IF NOT EXISTS idx_items_product ON receipt_items(product_key);
      CREATE TABLE IF NOT EXISTS card_uses (
        card_id TEXT NOT NULL,
        used_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_card_uses ON card_uses(card_id, used_at);
    `);
  },
  // v5 — shopping lists: one list per trip (its store, plan, and the receipt it ended with).
  async (db) => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS shopping_lists (
        id TEXT PRIMARY KEY NOT NULL,
        card_id TEXT,
        merchant TEXT,
        status TEXT NOT NULL,
        receipt_id TEXT,
        created_at INTEGER NOT NULL,
        started_at INTEGER,
        completed_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_lists_status ON shopping_lists(status, created_at);
      CREATE TABLE IF NOT EXISTS shopping_items (
        id TEXT PRIMARY KEY NOT NULL,
        list_id TEXT NOT NULL,
        position INTEGER NOT NULL,
        name TEXT NOT NULL,
        product_key TEXT,
        quantity REAL NOT NULL DEFAULT 1,
        checked INTEGER NOT NULL DEFAULT 0,
        planned_price REAL
      );
      CREATE INDEX IF NOT EXISTS idx_shopping_items_list ON shopping_items(list_id, position);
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
