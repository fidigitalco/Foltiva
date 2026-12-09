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
