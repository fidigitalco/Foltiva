import assert from 'node:assert/strict';
import { test } from 'node:test';

import { priceHistory, shiftMonth, summarizeMonth, summarizeProducts } from '../src/utils/spending.ts';

const at = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime();
const rec = (id: string, merchant: string, categoryId: string, total: number, when: number, confirmed = true) => ({
  id,
  merchant,
  categoryId,
  cardId: null,
  total,
  purchasedAt: when,
  status: confirmed ? ('confirmed' as const) : ('needsReview' as const),
});

const receipts = [
  rec('r1', 'Bazarstore', 'cat_supermarket', 120.5, at(2025, 2, 3)),
  rec('r2', 'BAZARSTORE', 'cat_supermarket', 94, at(2025, 2, 10)),
  rec('r3', 'Bravo', 'cat_supermarket', 172.2, at(2025, 2, 12), false),
  rec('r4', 'Firuzə', 'cat_food', 100, at(2025, 2, 20)),
  rec('r5', 'Bravo', 'cat_supermarket', 50, at(2025, 1, 28)),
];

test('month summary: total, by merchant (case-insensitive) and category, estimate flag', () => {
  const s = summarizeMonth(receipts, { year: 2025, month: 2 }, '?');
  assert.equal(s.total, 486.7);
  assert.equal(s.count, 4);
  assert.equal(s.estimate, true);
  assert.deepEqual(
    s.byMerchant.map((b) => [b.label, b.total, b.estimate]),
    [
      ['Bazarstore', 214.5, false],
      ['Bravo', 172.2, true],
      ['Firuzə', 100, false],
    ],
  );
  assert.deepEqual(
    s.byCategory.map((b) => [b.key, b.total]),
    [
      ['cat_supermarket', 386.7],
      ['cat_food', 100],
    ],
  );
  assert.deepEqual(shiftMonth({ year: 2025, month: 0 }, -1), { year: 2024, month: 11 });
});

test('price history and product summary: change, cheapest store, spend', () => {
  const map = new Map(receipts.map((r) => [r.id, r]));
  const milk = (receiptId: string, unitPrice: number, quantity = 1) => ({
    receiptId,
    name: 'Süd 1L',
    productKey: 'sud 1l',
    quantity,
    unit: null,
    unitPrice,
    total: Math.round(unitPrice * quantity * 100) / 100,
  });
  const items = [milk('r5', 2.3), milk('r1', 2.45, 2), milk('r3', 2.65)];
  assert.deepEqual(
    priceHistory('sud 1l', items, map).map((p) => p.unitPrice),
    [2.3, 2.45, 2.65],
  );
  const [p] = summarizeProducts(items, map);
  assert.equal(p!.times, 3);
  assert.equal(p!.spent, 9.85);
  assert.deepEqual(p!.change, { from: 2.45, to: 2.65 });
  assert.deepEqual(p!.byStore, [
    { merchant: 'Bazarstore', unitPrice: 2.45 },
    { merchant: 'Bravo', unitPrice: 2.65 },
  ]);
});
