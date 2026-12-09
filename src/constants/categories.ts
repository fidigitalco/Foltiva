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

/** Pro: extra category colors. */
export const PRO_CATEGORY_COLORS = [
  '#14B8A6',
  '#1E3A8A',
  '#9333EA',
  '#C026D3',
  '#BE123C',
  '#F97316',
  '#B45309',
  '#65A30D',
] as const;

/** Pro: extra icons for categories and card faces. */
export const PRO_ICONS: readonly CategoryIconName[] = [
  'utensils',
  'pizza',
  'wine',
  'fuel',
  'train',
  'bike',
  'bed',
  'film',
  'music',
  'gamepad',
  'graduation-cap',
  'stethoscope',
  'baby',
  'paw-print',
  'scissors',
  'wrench',
  'smartphone',
  'house',
  'leaf',
  'flower',
  'gem',
  'crown',
  'store',
  'landmark',
  'credit-card',
  'percent',
  'cake',
  'trophy',
];

/** Every icon a card face can show (card icons are a Pro feature). */
export const CARD_ICONS: readonly CategoryIconName[] = [
  ...CUSTOM_CATEGORY_ICONS,
  'shopping-cart',
  'shirt',
  'sparkles',
  'pill',
  ...PRO_ICONS,
];

export const isCategoryIconName = (value: unknown): value is CategoryIconName =>
  typeof value === 'string' && (CARD_ICONS as readonly string[]).includes(value);
