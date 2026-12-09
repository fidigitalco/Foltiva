/**
 * Turns shopping history into findings worth knowing: price changes, cheaper stores, trends,
 * month pace, and loyalty cards that weren't shown at the till. Pure (runs in Node tests).
 *
 * Insights only use data the user has confirmed, except "pace", which is labelled an estimate
 * by the UI when unconfirmed receipts are included.
 */

import {
  inMonth,
  merchantKey,
  priceHistory,
  monthOf,
  shiftMonth,
  summarizeMonth,
  summarizeProducts,
  type SpendItem,
  type SpendRecord,
} from './spending.ts';

export type Insight =
  | { kind: 'priceUp' | 'priceDown'; product: string; from: number; to: number; merchant: string | null }
  | { kind: 'cheaperAt'; product: string; merchant: string; price: number; other: string; otherPrice: number }
  | { kind: 'categoryTrend'; categoryId: string; percent: number; total: number }
  | { kind: 'pace'; projected: number; soFar: number }
  | { kind: 'topMerchant'; merchant: string; total: number; visits: number; average: number }
  | { kind: 'topProduct'; product: string; spent: number; times: number }
  | { kind: 'missedCard'; cardId: string; merchant: string; times: number };

export interface InsightInput {
  receipts: readonly SpendRecord[];
  items: readonly SpendItem[];
  /** When each card was shown (from the card's "show at the till" screen). */
  cardUses: readonly { cardId: string; usedAt: number }[];
  cards: readonly { id: string; name: string; isDemo?: boolean }[];
  now: number;
}

const DAY = 24 * 60 * 60 * 1000;
const sameDay = (a: number, b: number) => {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
};

/** Ordered from most to least useful; the UI shows the first ones. */
export const buildInsights = ({ receipts, items, cardUses, cards, now }: InsightInput): Insight[] => {
  const confirmed = receipts.filter((r) => r.status === 'confirmed' && r.total !== null);
  const byId = new Map(confirmed.map((r) => [r.id, r]));
  const out: Insight[] = [];
  const month = monthOf(now);

  // 1. Loyalty card not shown: confirmed receipts linked to a card, in the last 60 days,
  //    on days that card wasn't opened. The most direct money left on the table.
  const recent = confirmed.filter((r) => r.cardId && now - r.purchasedAt < 60 * DAY);
  const missed = new Map<string, { merchant: string; times: number }>();
  for (const r of recent) {
    const shown = cardUses.some((u) => u.cardId === r.cardId && sameDay(u.usedAt, r.purchasedAt));
    if (shown) continue;
    const card = cards.find((c) => c.id === r.cardId && !c.isDemo);
    if (!card) continue;
    const m = missed.get(card.id) ?? { merchant: r.merchant ?? card.name, times: 0 };
    m.times += 1;
    missed.set(card.id, m);
  }
  for (const [cardId, m] of [...missed].sort((a, b) => b[1].times - a[1].times)) {
    out.push({ kind: 'missedCard', cardId, merchant: m.merchant, times: m.times });
  }

  // 2. Prices: changes since the previous purchase, and a cheaper store for the same product.
  // A price change means the same product at the same store, last purchase vs the one before.
  const products = summarizeProducts(items, byId);
  for (const p of products) {
    const history = priceHistory(p.key, items, byId);
    const stores = new Set(history.map((h) => merchantKey(h.merchant)));
    for (const store of stores) {
      const atStore = history.filter((h) => merchantKey(h.merchant) === store);
      const last = atStore.at(-1);
      const prev = atStore.at(-2);
      if (!last || !prev || Math.abs(last.unitPrice - prev.unitPrice) / prev.unitPrice < 0.03) continue;
      out.push({
        kind: last.unitPrice > prev.unitPrice ? 'priceUp' : 'priceDown',
        product: p.name,
        from: prev.unitPrice,
        to: last.unitPrice,
        merchant: last.merchant,
      });
    }
  }
  for (const p of products) {
    const [cheapest, ...rest] = p.byStore;
    const dearest = rest.at(-1);
    if (cheapest && dearest && (dearest.unitPrice - cheapest.unitPrice) / dearest.unitPrice >= 0.05) {
      out.push({
        kind: 'cheaperAt',
        product: p.name,
        merchant: cheapest.merchant,
        price: cheapest.unitPrice,
        other: dearest.merchant,
        otherPrice: dearest.unitPrice,
      });
    }
  }

  // 3. Categories vs last month (only when both months have real data).
  const thisMonth = summarizeMonth(confirmed, month, '');
  const lastMonth = summarizeMonth(confirmed, shiftMonth(month, -1), '');
  for (const b of thisMonth.byCategory) {
    const prev = lastMonth.byCategory.find((x) => x.key === b.key);
    if (!prev || prev.total < 10) continue;
    const percent = Math.round(((b.total - prev.total) / prev.total) * 100);
    if (Math.abs(percent) >= 15) out.push({ kind: 'categoryTrend', categoryId: b.key, percent, total: b.total });
  }

  // 4. Month pace (from day 5, with at least 3 receipts this month).
  const day = new Date(now).getDate();
  const daysInMonth = new Date(month.year, month.month + 1, 0).getDate();
  const soFar = summarizeMonth(receipts, month, '');
  if (day >= 5 && soFar.count >= 3) {
    out.push({ kind: 'pace', projected: Math.round((soFar.total / day) * daysInMonth), soFar: soFar.total });
  }

  // 5. Where the money goes: top store and top product this month.
  const top = thisMonth.byMerchant[0];
  if (top && top.count >= 2) {
    out.push({
      kind: 'topMerchant',
      merchant: top.label,
      total: top.total,
      visits: top.count,
      average: Math.round((top.total / top.count) * 100) / 100,
    });
  }
  const monthItems = items.filter((i) => {
    const r = byId.get(i.receiptId);
    return r && inMonth(r.purchasedAt, month);
  });
  const topProduct = summarizeProducts(monthItems, byId)[0];
  if (topProduct && topProduct.times >= 2) {
    out.push({ kind: 'topProduct', product: topProduct.name, spent: topProduct.spent, times: topProduct.times });
  }

  return out;
};
