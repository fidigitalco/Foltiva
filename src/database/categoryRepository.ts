import type { Category, CategoryIconName } from '@/types';
import { getDatabase } from './client';

interface CategoryRow {
  id: string;
  key: string | null;
  name: string;
  icon: string;
  color: string;
  is_custom: number;
  sort_order: number;
  created_at: number;
}

const toCategory = (row: CategoryRow): Category => ({
  id: row.id,
  key: row.key,
  name: row.name,
  icon: row.icon as CategoryIconName,
  color: row.color,
  isCustom: row.is_custom === 1,
  sortOrder: row.sort_order,
  createdAt: row.created_at,
});

export const categoryRepository = {
  async getAll(): Promise<Category[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<CategoryRow>(
      'SELECT * FROM categories ORDER BY is_custom ASC, sort_order ASC, created_at ASC',
    );
    return rows.map(toCategory);
  },

  async upsert(category: Category): Promise<void> {
    const db = await getDatabase();
    await db.runAsync(
      `INSERT OR REPLACE INTO categories (id, key, name, icon, color, is_custom, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      category.id,
      category.key,
      category.name,
      category.icon,
      category.color,
      category.isCustom ? 1 : 0,
      category.sortOrder,
      category.createdAt,
    );
  },

  async removeCustom(): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM categories WHERE is_custom = 1');
  },

  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM categories WHERE id = ? AND is_custom = 1', id);
  },
};
