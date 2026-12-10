// Run with: npm run test:unit  (Node >= 22.6, uses built-in TypeScript type stripping; no extra deps)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CARD_DESIGNS,
  FREE_CARD_LIMIT,
  canAddCard,
  canUseDesign,
  cardLimitFor,
  countLimitedCards,
  isCardDesign,
  isOverFreeLimit,
  remainingSlots,
} from '../src/entitlements/plans.ts';

const cards = (user: number, demo = 0) => [
  ...Array.from({ length: user }, () => ({ isDemo: false })),
  ...Array.from({ length: demo }, () => ({ isDemo: true })),
];

test('free limit is 10 user cards', () => {
  assert.equal(FREE_CARD_LIMIT, 10);
  assert.equal(cardLimitFor(false), 10);
  assert.equal(cardLimitFor(true), null);
});

test('demo cards never count toward the limit', () => {
  assert.equal(countLimitedCards(cards(3, 6)), 3);
  assert.equal(canAddCard(countLimitedCards(cards(9, 6)), false), true);
});

test('free users can add up to the limit, not beyond', () => {
  assert.equal(canAddCard(0, false), true);
  assert.equal(canAddCard(9, false), true);
  assert.equal(canAddCard(10, false), false);
  assert.equal(remainingSlots(8, false), 2);
  assert.equal(remainingSlots(25, false), 0);
});

test('pro users are unlimited', () => {
  assert.equal(canAddCard(10_000, true), true);
  assert.equal(remainingSlots(10_000, true), null);
});

test('downgrade keeps existing cards: over-limit state is detected, never truncated', () => {
  const held = countLimitedCards(cards(35));
  assert.equal(held, 35);
  assert.equal(isOverFreeLimit(held, false), true);
  assert.equal(isOverFreeLimit(held, true), false);
  // Only *adding* is blocked; nothing in the rules removes or hides cards.
  assert.equal(canAddCard(held, false), false);
});

test('premium designs need Pro to choose, but a saved design stays selectable', () => {
  assert.equal(canUseDesign('classic', false), true);
  for (const d of CARD_DESIGNS.filter((x) => x.tier === 'pro')) {
    assert.equal(canUseDesign(d.id, false), false, d.id);
    assert.equal(canUseDesign(d.id, true), true, d.id);
    assert.equal(canUseDesign(d.id, false, d.id), true, `${d.id} kept after downgrade`);
  }
});

test('design ids are validated (unknown values from backups fall back)', () => {
  assert.equal(isCardDesign('aurora'), true);
  assert.equal(isCardDesign('holo'), false);
  assert.equal(isCardDesign(undefined), false);
});

test('palette options: free ones always, Pro ones need Pro, the current value stays selectable', async () => {
  const { canUseOption } = await import('../src/entitlements/plans.ts');
  const free = ['#111', '#222'] as const;
  assert.equal(canUseOption('#111', free, false), true);
  assert.equal(canUseOption('#999', free, false), false);
  assert.equal(canUseOption('#999', free, true), true);
  assert.equal(canUseOption('#999', free, false, '#999'), true);
  assert.equal(canUseOption<string | null>('gem', [], false, null), false);
});

test('the same code is found regardless of spaces and case', async () => {
  const { findCardWithCode } = await import('../src/utils/duplicates.ts');
  const list = [
    { id: 'a', barcodeValue: '2900 0104 8213 6' },
    { id: 'b', barcodeValue: 'member-42' },
    { id: 'c', barcodeValue: null },
  ];
  assert.equal(findCardWithCode(list, '2900010482136'), 'a');
  assert.equal(findCardWithCode(list, 'MEMBER-42'), 'b');
  assert.equal(findCardWithCode(list, 'MEMBER-42', 'b'), null);
  assert.equal(findCardWithCode(list, '123'), null);
  assert.equal(findCardWithCode(list, ''), null);
});
