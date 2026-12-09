import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { runMigrations } from './migrations';

// Kept from before the rename to Foltiva so existing installs keep their data.
const DB_NAME = 'kardly.db';

let dbPromise: Promise<SQLiteDatabase> | null = null;

/** Lazily opens the single app database and applies pending migrations exactly once. */
export const getDatabase = (): Promise<SQLiteDatabase> => {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await openDatabaseAsync(DB_NAME);
      // secure_delete overwrites removed rows with zeros, so deleted cards don't linger in free pages.
      await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
      await runMigrations(db);
      return db;
    })().catch((error: unknown) => {
      dbPromise = null;
      throw error;
    });
  }
  return dbPromise;
};

/** Reclaims free pages and truncates the WAL so erased data is not left behind in the database files. */
export const compactDatabase = async (): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');
  await db.execAsync('VACUUM;');
};
