/**
 * Shopping list logic: price estimates from the user's own receipts, and comparing a list with the
 * receipt of the trip. Pure and dependency-free (runs in Node tests).
 */
import { fold } from './receipt.ts';
import type { ProductSummary, SpendItem, SpendRecord } from './spending.ts';
import { unitPriceOf } from './spending.ts';

export interface ListItem {
  id: string;
  name: string;
  /** The product this item was picked from (receipt history), when the user chose one. */
  productKey: string | null;
  quantity: number;
  checked: boolean;
}

/** The store a list is for: its loyalty card and/or the merchant name printed on receipts. */
export interface ListStore {
  cardId: string | null;
  merchant: string | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const words = (s: string) =>
  fold(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * True when every word the user typed starts a word of the product name, so "süd" matches
 * "SUD PALS 3.2% 1L" and "yum 10" matches "Yumurta 10 ed", but "süd" does not match "Pasta".
 */
export const nameMatches = (typed: string, product: string): boolean => {
  const want = words(typed);
  if (want.length === 0) return false;
  const have = words(product);
  return want.every((w) => have.some((h) => h.startsWith(w)));
};

/** Products from the user's history that fit what is being typed, most bought first. */
export const suggestProducts = (query: string, products: readonly ProductSummary[], limit = 5): ProductSummary[] => {
  if (!query.trim()) return [];
  return products
    .filter((p) => nameMatches(query, p.name))
    .sort((a, b) => b.times - a.times)
    .slice(0, limit);
};

/** Whether a receipt was made at the list's store (same card, or the same merchant name). */
export const atStore = (receipt: Pick<SpendRecord, 'cardId' | 'merchant'>, store: ListStore): boolean => {
  if (store.cardId && receipt.cardId === store.cardId) return true;
  if (!store.merchant || !receipt.merchant) return false;
  const a = fold(store.merchant).trim();
  const b = fold(receipt.merchant).trim();
  return a.length > 1 && (b.includes(a) || a.includes(b));
};

export interface ItemPrice {
  /** Last price per unit paid for this product. */
  unitPrice: number;
  /** True when that price was paid at the list's store. */
  atStore: boolean;
  merchant: string | null;
  /** A cheaper latest price at another store, when there is one (at least 5 qəpik less). */
  cheaper: { merchant: string; unitPrice: number } | null;
}

/** Items of the receipts, in date order, that belong to one product. */
const pointsOf = (key: string, items: readonly SpendItem[], receipts: ReadonlyMap<string, SpendRecord>) =>
  items
    .filter((i) => i.productKey === key && receipts.has(i.receiptId))
    .map((i) => ({ item: i, receipt: receipts.get(i.receiptId)!, price: unitPriceOf(i) }))
    .filter((p): p is typeof p & { price: number } => p.price !== null)
    .sort((a, b) => a.receipt.purchasedAt - b.receipt.purchasedAt);

/** The product key a list item stands for: the one picked, else the best name match in the history. */
export const resolveProduct = (item: Pick<ListItem, 'name' | 'productKey'>, products: readonly ProductSummary[]) => {
  if (item.productKey && products.some((p) => p.key === item.productKey)) return item.productKey;
  return suggestProducts(item.name, products, 1)[0]?.key ?? null;
};

/** What this item last cost, preferring the list's store. Null when it was never bought. */
export const priceFor = (
  item: Pick<ListItem, 'name' | 'productKey'>,
  store: ListStore,
  products: readonly ProductSummary[],
  items: readonly SpendItem[],
  receipts: ReadonlyMap<string, SpendRecord>,
): ItemPrice | null => {
  const key = resolveProduct(item, products);
  if (!key) return null;
  const points = pointsOf(key, items, receipts);
  if (points.length === 0) return null;
  const here = points.filter((p) => atStore(p.receipt, store)).at(-1);
  const chosen = here ?? points.at(-1)!;
  const latestByStore = new Map<string, number>();
  for (const p of points)
    if (p.receipt.merchant && !atStore(p.receipt, store)) latestByStore.set(p.receipt.merchant, p.price);
  let cheaper: ItemPrice['cheaper'] = null;
  for (const [merchant, unitPrice] of latestByStore) {
    if (unitPrice <= chosen.price - 0.05 && (!cheaper || unitPrice < cheaper.unitPrice))
      cheaper = { merchant, unitPrice };
  }
  return { unitPrice: chosen.price, atStore: !!here, merchant: chosen.receipt.merchant, cheaper };
};

/** Sum of the known prices × quantity, and how many items have no known price. */
export const estimateList = (prices: readonly { quantity: number; price: ItemPrice | null }[]) => {
  let total = 0;
  let unknown = 0;
  for (const { quantity, price } of prices) {
    if (price) total += price.unitPrice * Math.max(1, quantity);
    else unknown += 1;
  }
  return { total: round2(total), unknown };
};

export interface Comparison {
  /** Items on the list found on the receipt, with what was planned and what was paid. */
  bought: { item: ListItem; receiptItem: SpendItem; planned: number | null; paid: number }[];
  /** Items on the list that are not on the receipt. */
  missed: ListItem[];
  /** Receipt lines that were not on the list. */
  extra: SpendItem[];
  /** Total of the receipt lines that were not on the list. */
  extraTotal: number;
}

/**
 * Compares a list with the receipt of the trip. Each receipt line is used at most once; a list item
 * matches a line by its product key first, then by name.
 */
export const compareWithReceipt = (
  list: readonly ListItem[],
  receiptItems: readonly SpendItem[],
  plannedPrice: (item: ListItem) => number | null,
): Comparison => {
  const used = new Set<number>();
  const bought: Comparison['bought'] = [];
  const missed: ListItem[] = [];
  for (const item of list) {
    let index = item.productKey
      ? receiptItems.findIndex((r, i) => !used.has(i) && r.productKey === item.productKey)
      : -1;
    if (index < 0) index = receiptItems.findIndex((r, i) => !used.has(i) && nameMatches(item.name, r.name));
    if (index < 0) {
      missed.push(item);
      continue;
    }
    used.add(index);
    const receiptItem = receiptItems[index]!;
    bought.push({
      item,
      receiptItem,
      planned: plannedPrice(item),
      paid: unitPriceOf(receiptItem) ?? receiptItem.total,
    });
  }
  const extra = receiptItems.filter((_, i) => !used.has(i));
  return { bought, missed, extra, extraTotal: round2(extra.reduce((s, r) => s + r.total, 0)) };
};
