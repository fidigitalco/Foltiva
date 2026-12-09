import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildInsights } from '../src/utils/insights.ts';

const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime();
const NOW = at(2025, 2, 20);
const rec = (
  id: string,
  merchant: string,
  categoryId: string,
  total: number,
  when: number,
  cardId: string | null = null,
  confirmed = true,
) => ({
  id,
  merchant,
  categoryId,
  cardId,
  total,
  purchasedAt: when,
  status: confirmed ? ('confirmed' as const) : ('needsReview' as const),
});
const item = (receiptId: string, name: string, unitPrice: number) => ({
  receiptId,
  name,
  productKey: name.toLowerCase(),
  quantity: 1,
  unit: null,
  unitPrice,
  total: unitPrice,
});

test('insights: missed card, price change, cheaper store, trend, pace, top store and product', () => {
  const receipts = [
    rec('f1', 'Bravo', 'cat_supermarket', 40, at(2025, 1, 10), 'bravo'),
    rec('f2', 'Firuzə', 'cat_food', 50, at(2025, 1, 12)),
    rec('m1', 'Bravo', 'cat_supermarket', 60, at(2025, 2, 2), 'bravo'),
    rec('m2', 'Bravo', 'cat_supermarket', 80, at(2025, 2, 9), 'bravo'),
    rec('m3', 'Bazarstore', 'cat_supermarket', 30, at(2025, 2, 15)),
    rec('m4', 'Firuzə', 'cat_food', 100, at(2025, 2, 18)),
    rec('m5', 'Araz', 'cat_supermarket', 999, at(2025, 2, 19), null, false), // unconfirmed: ignored
  ];
  const items = [
    item('f1', 'Süd 1L', 2.3),
    item('m1', 'Süd 1L', 2.3),
    item('m2', 'Süd 1L', 2.65),
    item('m3', 'Süd 1L', 2.4),
  ];
  const insights = buildInsights({
    receipts,
    items,
    cardUses: [{ cardId: 'bravo', usedAt: at(2025, 2, 2) + 3600_000 }], // shown on m1's day only
    cards: [{ id: 'bravo', name: 'Bravo' }],
    now: NOW,
  });
  const kinds = insights.map((i) => i.kind);
  assert.equal(kinds[0], 'missedCard');
  assert.deepEqual(insights[0], { kind: 'missedCard', cardId: 'bravo', merchant: 'Bravo', times: 2 });
  assert.ok(insights.some((i) => i.kind === 'priceUp' && i.from === 2.3 && i.to === 2.65));
  assert.ok(
    insights.some(
      (i) => i.kind === 'cheaperAt' && i.merchant === 'Bazarstore' && i.price === 2.4 && i.other === 'Bravo',
    ),
  );
  assert.ok(insights.some((i) => i.kind === 'categoryTrend' && i.categoryId === 'cat_food' && i.percent === 100));
  const pace = insights.find((i) => i.kind === 'pace');
  assert.ok(pace && pace.kind === 'pace' && pace.soFar === 1269); // pace counts unconfirmed too (shown as estimate)
  assert.ok(
    insights.some((i) => i.kind === 'topMerchant' && i.merchant === 'Bravo' && i.visits === 2 && i.average === 70),
  );
  assert.ok(insights.some((i) => i.kind === 'topProduct' && i.product === 'Süd 1L' && i.times === 3));
});

test('no insights from nothing', () => {
  assert.deepEqual(buildInsights({ receipts: [], items: [], cardUses: [], cards: [], now: NOW }), []);
});
