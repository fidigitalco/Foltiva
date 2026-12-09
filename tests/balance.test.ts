import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDelta, parseAmount } from '../src/utils/balance.ts';

test('parseAmount accepts grouping spaces and either decimal mark', () => {
  assert.equal(parseAmount('1250'), 1250);
  assert.equal(parseAmount('1 250,50'), 1250.5);
  assert.equal(parseAmount('45.5'), 45.5);
  assert.equal(parseAmount('-10'), -10);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('12a'), null);
  assert.equal(parseAmount('1,2,3'), null);
});

test('formatDelta is signed', () => {
  assert.equal(formatDelta(250, 'en-US'), '+250');
  assert.equal(formatDelta(-40, 'en-US'), '−40');
});

test('guessCardName picks the big printed name, not numbers or generic words', async () => {
  const { guessCardName } = await import('../src/utils/cardRecognition.ts');
  const line = (text: string, height: number, top = 0.5, confidence = 0.9) => ({ text, height, top, confidence });
  assert.equal(
    guessCardName(
      [line('BONUS CARD', 0.05, 0.6), line('BRAVO', 0.12, 0.1), line('2900 0104 8213', 0.06, 0.8)],
      ['2900010482136'],
    ),
    'Bravo',
  );
  assert.equal(guessCardName([line('www.bravo.az', 0.1), line('1234567', 0.2)]), null);
  assert.equal(guessCardName([line('McDonald’s', 0.1)]), 'McDonald’s');
});

test('guessCardName returns null rather than a wrong name', async () => {
  const { guessCardName } = await import('../src/utils/cardRecognition.ts');
  const line = (text: string, height: number, top = 0.5, confidence = 0.9) => ({ text, height, top, confidence });
  // Small print only (terms, addresses) is never the name.
  assert.equal(guessCardName([line('Terms and conditions apply', 0.02)]), null);
  // Unsure readings are dropped.
  assert.equal(guessCardName([line('Brvao', 0.15, 0.1, 0.35)]), null);
  // Symbol-heavy OCR noise is dropped; the real name wins.
  assert.equal(guessCardName([line('#%&*ab*&', 0.2, 0.1), line('Araz', 0.1, 0.2)]), 'Araz');
});
