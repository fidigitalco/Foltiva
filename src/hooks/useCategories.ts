import { useCallback, useMemo } from 'react';

import { categoryLabel } from '@/i18n';
import { useWalletStore } from '@/store/walletStore';
import type { Category } from '@/types';
import { useT } from './useT';

export const useCategories = () => {
  const categories = useWalletStore((s) => s.categories);
  const t = useT();
  const byId = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c])) as Record<string, Category>,
    [categories],
  );
  const label = useCallback((c: Category | undefined) => categoryLabel(t, c), [t]);
  const labelFor = useCallback((id: string) => categoryLabel(t, byId[id]), [t, byId]);
  return { categories, byId, label, labelFor };
};
