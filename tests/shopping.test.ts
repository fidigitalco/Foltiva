import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  compareWithReceipt,
  estimateList,
  nameMatches,
  priceFor,
  suggestProducts,
  type ListItem,
} from '../src/utils/shopping.ts';
import { summarizeProducts, type SpendItem, type SpendRecord } from '../src/utils/spending.ts';

const at = (d: number) => new Date(2026, 10, d, 12).getTime();
const rec = (id: string, merchant: string, when: number, cardId: string | null = null): SpendRecord => ({
  id,
  merchant,
  categoryId: 'cat_supermarket',
  cardId,
  total: 10,
  purchasedAt: when,
  status: 'confirmed',
});
const item = (receiptId: string, name: string, key: string, total: number, quantity = 1): SpendItem => ({
  receiptId,
  name,
  productKey: key,
  quantity,
  unit: null,
  unitPrice: null,
  total,
});

const receipts = new Map(
  [
    rec('r1', 'Bazarstore', at(1), 'card_bazar'),
    rec('r2', 'Araz Market', at(5)),
    rec('r3', 'BAZARSTORE GƏNCLİK', at(9)),
  ].map((r) => [r.id, r]),
);
const items = [
  item('r1', 'SÜD PALS 3.2% 1L', 'sud pals 1l', 2.3),
  item('r2', 'SÜD PALS 3.2% 1L', 'sud pals 1l', 2.2),
  item('r3', 'SÜD PALS 3.2% 1L', 'sud pals 1l', 2.65),
  item('r1', 'Yumurta 10 əd', 'yumurta 10 ed', 3.8),
  item('r3', 'Çörək Zavod', 'corek zavod', 1.6, 2),
];
const products = summarizeProducts(items, receipts);
const list = (name: string, productKey: string | null = null, quantity = 1): ListItem => ({
  id: name,
  name,
  productKey,
  quantity,
  checked: false,
});

test('names match by word starts, folding Azerbaijani letters', () => {
  assert.equal(nameMatches('süd', 'SUD PALS 3.2% 1L'), true);
  assert.equal(nameMatches('yum 10', 'Yumurta 10 əd'), true);
  assert.equal(nameMatches('süd', 'Pasta Süddə'), true); // suffixes: süd → süddə
  assert.equal(nameMatches('süd', 'Kəsmik Pastasüd'), false);
  assert.equal(nameMatches('', 'Süd'), false);
  assert.deepEqual(
    suggestProducts('süd', products).map((p) => p.key),
    ['sud pals 1l'],
  );
});

test('price: the last price at the list store, plus a cheaper store when there is one', () => {
  const store = { cardId: 'card_bazar', merchant: 'Bazarstore' };
  const p = priceFor(list('Süd'), store, products, items, receipts)!;
  // r3 is Bazarstore by name (the card was not linked), and it is the latest there.
  assert.equal(p.unitPrice, 2.65);
  assert.equal(p.atStore, true);
  assert.deepEqual(p.cheaper, { merchant: 'Araz Market', unitPrice: 2.2 });

  const elsewhere = priceFor(list('Süd'), { cardId: null, merchant: 'Bolmart' }, products, items, receipts)!;
  assert.equal(elsewhere.atStore, false);
  assert.equal(elsewhere.unitPrice, 2.65);

  assert.equal(priceFor(list('Banan'), store, products, items, receipts), null);
  // Quantity-aware unit price: 1.60 for 2 loaves is 0.80 each.
  assert.equal(priceFor(list('Çörək'), store, products, items, receipts)!.unitPrice, 0.8);
});

test('estimate multiplies by quantity and counts unknown prices', () => {
  const store = { cardId: 'card_bazar', merchant: 'Bazarstore' };
  const rows = [list('Süd', null, 2), list('Yumurta'), list('Banan')].map((i) => ({
    quantity: i.quantity,
    price: priceFor(i, store, products, items, receipts),
  }));
  assert.deepEqual(estimateList(rows), { total: 9.1, unknown: 1 });
});

test('comparison: bought, missed and extra lines, each receipt line used once', () => {
  const trip = [
    item('t', 'SÜD PALS 3.2% 1L', 'sud pals 1l', 2.5),
    item('t', 'Çipsi Lays', 'cipsi lays', 3.4),
    item('t', 'Yumurta 10 əd', 'yumurta 10 ed', 3.9),
  ];
  const c = compareWithReceipt([list('Süd', 'sud pals 1l'), list('Süd'), list('Yumurta'), list('Banan')], trip, (i) =>
    i.name === 'Süd' ? 2.65 : null,
  );
  assert.deepEqual(
    c.bought.map((b) => [b.item.name, b.receiptItem.name, b.planned, b.paid]),
    [
      ['Süd', 'SÜD PALS 3.2% 1L', 2.65, 2.5],
      ['Yumurta', 'Yumurta 10 əd', null, 3.9],
    ],
  );
  assert.deepEqual(
    c.missed.map((m) => m.name),
    ['Süd', 'Banan'],
  );
  assert.deepEqual(
    c.extra.map((e) => e.name),
    ['Çipsi Lays'],
  );
  assert.equal(c.extraTotal, 3.4);
});
