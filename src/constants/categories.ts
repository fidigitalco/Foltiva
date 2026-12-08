import type { Category, CategoryIconName } from '@/types';

interface BuiltInCategory {
  id: string;
  key: string;
  name: string;
  icon: CategoryIconName;
  color: string;
}

export const OTHER_CATEGORY_ID = 'cat_other';

export const BUILT_IN_CATEGORIES: readonly BuiltInCategory[] = [
  { id: 'cat_shopping', key: 'shopping', name: 'Shopping', icon: 'shopping-bag', color: '#6366F1' },
  { id: 'cat_supermarket', key: 'supermarket', name: 'Supermarket', icon: 'shopping-cart', color: '#10B981' },
  { id: 'cat_food', key: 'food', name: 'Food & Coffee', icon: 'coffee', color: '#B45309' },
  { id: 'cat_fashion', key: 'fashion', name: 'Fashion', icon: 'shirt', color: '#DB2777' },
  { id: 'cat_beauty', key: 'beauty', name: 'Beauty', icon: 'sparkles', color: '#C026D3' },
  { id: 'cat_pharmacy', key: 'pharmacy', name: 'Pharmacy', icon: 'pill', color: '#0EA5E9' },
  { id: 'cat_fitness', key: 'fitness', name: 'Fitness', icon: 'dumbbell', color: '#EF4444' },
  { id: 'cat_travel', key: 'travel', name: 'Travel', icon: 'plane', color: '#3B82F6' },
  { id: 'cat_entertainment', key: 'entertainment', name: 'Entertainment', icon: 'ticket', color: '#F59E0B' },
  { id: OTHER_CATEGORY_ID, key: 'other', name: 'Other', icon: 'tag', color: '#64748B' },
];

export const builtInCategoryRows = (now: number): Category[] =>
  BUILT_IN_CATEGORIES.map((c, index) => ({
    ...c,
    isCustom: false,
    sortOrder: index,
    createdAt: now,
  }));

export const CUSTOM_CATEGORY_ICONS: readonly CategoryIconName[] = [
  'tag',
  'heart',
  'star',
  'gift',
  'book',
  'car',
  'briefcase',
  'ticket',
  'coffee',
  'shopping-bag',
  'dumbbell',
  'plane',
];

export const CATEGORY_COLORS = [
  '#10B981',
  '#0EA5E9',
  '#6366F1',
  '#A855F7',
  '#DB2777',
  '#EF4444',
  '#F59E0B',
  '#64748B',
] as const;
