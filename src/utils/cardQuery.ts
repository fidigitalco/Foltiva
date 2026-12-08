import type { Card, Category, SortMode } from '@/types';
import { normalizeForSearch } from './text';

export interface CardQuery {
  search?: string;
  categoryId?: string | null;
  favoritesOnly?: boolean;
  sort?: SortMode;
}

export const sortCards = (cards: Card[], sort: SortMode): Card[] => {
  const copy = [...cards];
  if (sort === 'alphabetical') {
    copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  } else {
    copy.sort((a, b) => b.createdAt - a.createdAt);
  }
  return copy;
};

/** Pure, local filtering. `categoryLabel` resolves the translated name so search matches the UI language. */
export const queryCards = (
  cards: Card[],
  query: CardQuery,
  categoryLabel: (category: Category | undefined) => string,
  categoriesById: Record<string, Category>,
): Card[] => {
  const needle = query.search ? normalizeForSearch(query.search) : '';
  const filtered = cards.filter((card) => {
    if (query.favoritesOnly && !card.isFavorite) return false;
    if (query.categoryId && card.categoryId !== query.categoryId) return false;
    if (!needle) return true;
    const category = categoriesById[card.categoryId];
    const haystack = normalizeForSearch(
      [card.name, categoryLabel(category), category?.name ?? '', card.description ?? '', card.notes ?? ''].join(' '),
    );
    return haystack.includes(needle);
  });
  return sortCards(filtered, query.sort ?? 'recent');
};
