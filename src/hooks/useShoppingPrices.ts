import { useMemo } from 'react';

import { useReceiptStore } from '@/store/receiptStore';
import type { ShoppingItem, ShoppingList } from '@/types';
import { estimateList, priceFor, type ItemPrice } from '@/utils/shopping';
import { summarizeProducts } from '@/utils/spending';

/** Receipt history, ready for shopping-list lookups. */
export const usePurchaseHistory = () => {
  const receipts = useReceiptStore((s) => s.receipts);
  const itemsByReceipt = useReceiptStore((s) => s.items);
  return useMemo(() => {
    const items = Object.values(itemsByReceipt).flat();
    const byId = new Map(receipts.map((r) => [r.id, r]));
    return { items, byId, products: summarizeProducts(items, byId) };
  }, [receipts, itemsByReceipt]);
};

/** The last known price of each item on a list (at its store when possible) and the estimate. */
export const useShoppingPrices = (list: ShoppingList | undefined, listItems: readonly ShoppingItem[]) => {
  const history = usePurchaseHistory();
  return useMemo(() => {
    const store = { cardId: list?.cardId ?? null, merchant: list?.merchant ?? null };
    const prices: Record<string, ItemPrice | null> = {};
    for (const item of listItems)
      prices[item.id] = priceFor(item, store, history.products, history.items, history.byId);
    const estimate = estimateList(listItems.map((i) => ({ quantity: i.quantity, price: prices[i.id] ?? null })));
    return { prices, estimate, history };
  }, [list?.cardId, list?.merchant, listItems, history]);
};
