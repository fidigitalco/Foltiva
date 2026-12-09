/**
 * Monthly shopping statistics. Pure and dependency-free (runs in Node tests).
 * Totals that include receipts the user hasn't confirmed yet are flagged as estimates.
 */

export interface SpendRecord {
  id: string;
  merchant: string | null;
  categoryId: string;
  cardId: string | null;
  total: number | null;
  purchasedAt: number;
  status: 'needsReview' | 'confirmed';
}

export interface SpendItem {
  receiptId: string;
  name: string;
  productKey: string;
  quantity: number;
  unit: string | null;
  unitPrice: number | null;
  total: number;
}

export interface Bucket {
  key: string;
  label: string;
  total: number;
  count: number;
  /** True when part of the amount comes from unconfirmed receipts. */
  estimate: boolean;
}

export interface MonthKey {
  year: number;
  /** 0–11 */
  month: number;
}

export const monthOf = (ms: number): MonthKey => {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() };
};

export const shiftMonth = ({ year, month }: MonthKey, by: number): MonthKey => {
  const d = new Date(year, month + by, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
};

export const inMonth = (ms: number, { year, month }: MonthKey): boolean => {
  const d = new Date(ms);
  return d.getFullYear() === year && d.getMonth() === month;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

const bucketize = <T extends SpendRecord>(records: readonly T[], keyOf: (r: T) => { key: string; label: string }) => {
  const map = new Map<string, Bucket>();
  for (const r of records) {
    if (r.total === null) continue;
    const { key, label } = keyOf(r);
    const b = map.get(key) ?? { key, label, total: 0, count: 0, estimate: false };
    b.total = round2(b.total + r.total);
    b.count += 1;
    b.estimate ||= r.status !== 'confirmed';
    map.set(key, b);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
};

export interface MonthSummary {
  total: number;
  count: number;
  estimate: boolean;
  byMerchant: Bucket[];
  byCategory: Bucket[];
}

/** Normalised merchant key, so "BAZARSTORE" and "Bazarstore" count together. */
export const merchantKey = (m: string | null): string => (m ?? '').trim().toLocaleLowerCase('en') || '—';

export const summarizeMonth = (
  records: readonly SpendRecord[],
  month: MonthKey,
  unknownMerchant: string,
): MonthSummary => {
  const list = records.filter((r) => inMonth(r.purchasedAt, month) && r.total !== null);
  return {
    total: round2(list.reduce((s, r) => s + (r.total ?? 0), 0)),
    count: list.length,
    estimate: list.some((r) => r.status !== 'confirmed'),
    byMerchant: bucketize(list, (r) => ({
      key: merchantKey(r.merchant),
      label: r.merchant?.trim() || unknownMerchant,
    })),
    byCategory: bucketize(list, (r) => ({ key: r.categoryId, label: r.categoryId })),
  };
};

export interface PricePoint {
  receiptId: string;
  merchant: string | null;
  at: number;
  /** Price per unit (per piece, kg or l). */
  unitPrice: number;
  confirmed: boolean;
}

/** Price per unit of an item: the printed unit price, else total ÷ quantity. */
export const unitPriceOf = (item: Pick<SpendItem, 'unitPrice' | 'total' | 'quantity'>): number | null => {
  if (item.unitPrice !== null && item.unitPrice > 0) return item.unitPrice;
  if (item.quantity > 0 && item.total > 0) return round2(item.total / item.quantity);
  return null;
};

/** Every price paid for one product, oldest first. */
export const priceHistory = (
  key: string,
  items: readonly SpendItem[],
  receipts: ReadonlyMap<string, SpendRecord>,
): PricePoint[] =>
  items
    .filter((i) => i.productKey === key)
    .flatMap((i) => {
      const r = receipts.get(i.receiptId);
      const price = unitPriceOf(i);
      return r && price !== null
        ? [
            {
              receiptId: r.id,
              merchant: r.merchant,
              at: r.purchasedAt,
              unitPrice: price,
              confirmed: r.status === 'confirmed',
            },
          ]
        : [];
    })
    .sort((a, b) => a.at - b.at);

export interface ProductSummary {
  key: string;
  name: string;
  spent: number;
  times: number;
  last: PricePoint | null;
  /** Price change between the last two purchases (null with one purchase). */
  change: { from: number; to: number } | null;
  /** Lowest latest price per store, cheapest first. */
  byStore: { merchant: string; unitPrice: number }[];
}

export const summarizeProducts = (
  items: readonly SpendItem[],
  receipts: ReadonlyMap<string, SpendRecord>,
): ProductSummary[] => {
  const groups = new Map<string, SpendItem[]>();
  for (const i of items) {
    if (!i.productKey || i.total <= 0 || !receipts.has(i.receiptId)) continue;
    (groups.get(i.productKey) ?? groups.set(i.productKey, []).get(i.productKey)!).push(i);
  }
  const out: ProductSummary[] = [];
  for (const [key, list] of groups) {
    const history = priceHistory(key, list, receipts);
    const last = history.at(-1) ?? null;
    const prev = history.at(-2) ?? null;
    const latestByStore = new Map<string, number>();
    for (const p of history) if (p.merchant) latestByStore.set(p.merchant, p.unitPrice);
    out.push({
      key,
      name: list.at(-1)!.name,
      spent: round2(list.reduce((s, i) => s + i.total, 0)),
      times: list.length,
      last,
      change:
        last && prev && Math.abs(last.unitPrice - prev.unitPrice) >= 0.01
          ? { from: prev.unitPrice, to: last.unitPrice }
          : null,
      byStore: [...latestByStore.entries()]
        .map(([merchant, unitPrice]) => ({ merchant, unitPrice }))
        .sort((a, b) => a.unitPrice - b.unitPrice),
    });
  }
  return out.sort((a, b) => b.spent - a.spent);
};
