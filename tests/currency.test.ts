import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatMoney } from '../src/utils/balance.ts';
import { currencyOf, detectCurrency } from '../src/utils/currency.ts';

test('the currency printed on a receipt is recognised', () => {
  assert.equal(detectCurrency(['Ödənilib nağd AZN: 0.00', '=0.37 AZN']), 'AZN');
  assert.equal(detectCurrency(['ИТОГО 370,00 руб.']), 'RUB');
  assert.equal(detectCurrency(['TOPLAM 125,50 TL']), 'TRY');
  assert.equal(detectCurrency(['Сума 85,00 грн']), 'UAH');
  assert.equal(detectCurrency(['Итого 2 400 ₸']), 'KZT');
  assert.equal(detectCurrency(['Total 12.40 €']), 'EUR');
  assert.equal(detectCurrency(['TOTAL $8.99']), 'USD');
  assert.equal(detectCurrency(['Cəmi 6.02', 'Nağd 10.00']), null);
  // "tl" inside a word, "rub" inside "rubber" are not currencies.
  assert.equal(detectCurrency(['Bottle cap', 'Rubber gloves 2.00']), null);
});

test('money is shown with each currency’s own sign', () => {
  assert.equal(formatMoney(10.49, 'AZN', 'en'), '10.49 ₼');
  assert.equal(formatMoney(10.49, '₼', 'en'), '10.49 ₼'); // receipts saved before codes
  assert.equal(formatMoney(8.99, 'USD', 'en'), '$8.99');
  assert.equal(formatMoney(-2.5, 'RUB', 'en'), '−2.50 ₽');
  assert.equal(currencyOf('try').symbol, '₺');
});
