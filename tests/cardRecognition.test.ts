import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guessCategoryKey, matchBrand, recognizeCard } from '../src/utils/cardRecognition.ts';

const line = (text: string, height = 0.08, top = 0.5, confidence = 0.9, alternatives: string[] = []) => ({
  text,
  height,
  top,
  confidence,
  alternatives,
});

test('a known brand gives its exact name and category, even from low-confidence or squashed text', () => {
  assert.deepEqual(recognizeCard([line('BAKUELECTRONICS', 0.1, 0.1, 0.35)]), {
    name: 'Baku Electronics',
    categoryKey: 'shopping',
  });
  assert.deepEqual(recognizeCard([line('bonus kart'), line('ARAZ', 0.15, 0.1)]), {
    name: 'Araz',
    categoryKey: 'supermarket',
  });
  // Found through an alternative reading.
  assert.equal(matchBrand([line('Kcntakt', 0.1, 0.1, 0.6, ['Kontakt'])])?.name, 'Kontakt');
});

test('short brand names only match as whole words', () => {
  assert.equal(matchBrand([line('Global bimetal')]), null);
  assert.equal(matchBrand([line('OBA')])?.name, 'OBA');
  assert.equal(matchBrand([line('Foobar')]), null);
});

test('category comes from keywords when the brand is unknown', () => {
  assert.equal(guessCategoryKey([line('Zəfəran Aptek'), line('bonus kart')]), 'pharmacy');
  assert.equal(guessCategoryKey([line('Green Coffee')]), 'food');
  assert.equal(guessCategoryKey([line('Фитнес клуб')]), 'fitness');
  assert.equal(guessCategoryKey([line('1234 5678')]), null);
});

test('when the card gives no name, the whole photo is tried; unknown text stays unnamed', () => {
  const card = [line('2900 0104 8213', 0.06)];
  const photo = [line('Lumina', 0.12, 0.2)];
  assert.deepEqual(recognizeCard(card, photo, ['290001048213']), { name: 'Lumina', categoryKey: null });
  assert.deepEqual(recognizeCard(card, [], ['290001048213']), { name: null, categoryKey: null });
});
