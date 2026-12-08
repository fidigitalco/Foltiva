import { getDatabase } from './client';

export type SettingKey = 'theme' | 'language' | 'haptics' | 'demoSeeded' | 'sort' | 'presentRotated';

export const settingsRepository = {
  async getAll(): Promise<Partial<Record<SettingKey, string>>> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<{ key: SettingKey; value: string }>('SELECT key, value FROM settings');
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  },

  async set(key: SettingKey, value: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
  },
};
