// Run with: npm run test:unit
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { extractCardNumber, looksLikePaymentCard, passesLuhn } from '../src/utils/cardNumber.ts';
import { guessCategoryFromName } from '../src/utils/cardRecognition.ts';

const line = (text: string, height = 0.05, confidence = 0.9) => ({ text, height, confidence });

test('reads a grouped 16-digit printed number', () => {
  assert.equal(extractCardNumber([line('DENTAL CLINIC'), line('1234 5678 9012 3456', 0.08)]), '1234567890123456');
  assert.equal(extractCardNumber([line('No: 0012-3456-7890')]), '001234567890');
  assert.equal(extractCardNumber([line('9988776655443322')]), '9988776655443322');
});

test('fixes letters OCR reads in place of digits', () => {
  assert.equal(extractCardNumber([line('1234 5678 9O12 3456')]), '1234567890123456');
});

test('ignores phone numbers, dates and short numbers', () => {
  assert.equal(extractCardNumber([line('+994 50 123 45 67')]), null);
  assert.equal(extractCardNumber([line('Tel: 012 555 12 34')]), null);
  assert.equal(extractCardNumber([line('Valid until 12.03.2027')]), null);
  assert.equal(extractCardNumber([line('Card 1234')]), null);
  assert.equal(extractCardNumber([line('BONUS CARD')]), null);
});

test('prefers the longest, largest number', () => {
  const lines = [line('+994 12 555 55 55'), line('Kod 12345678', 0.03), line('5555 4444 3333 2222', 0.07)];
  assert.equal(extractCardNumber(lines), '5555444433332222');
});

test('Luhn and payment-card warning', () => {
  assert.equal(passesLuhn('4111111111111111'), true);
  assert.equal(passesLuhn('4111111111111112'), false);
  assert.equal(looksLikePaymentCard('4111 1111 1111 1111'), true);
  assert.equal(looksLikePaymentCard('5555555555554444'), true);
  // Luhn-valid but not a payment prefix, or wrong length: a loyalty card.
  assert.equal(looksLikePaymentCard('9111111111111110'), false);
  assert.equal(looksLikePaymentCard('41111111'), false);
});

test('guesses a category from a typed card name', () => {
  assert.equal(guessCategoryFromName('Bravo'), 'supermarket');
  assert.equal(guessCategoryFromName('Smile Dental Klinika'), 'pharmacy');
  assert.equal(guessCategoryFromName('Stomatoloji mərkəz'), 'pharmacy');
  assert.equal(guessCategoryFromName('Zara'), 'fashion');
  assert.equal(guessCategoryFromName('Qwerty'), null);
  assert.equal(guessCategoryFromName('a'), null);
});

test('share link round-trips a card through the fragment', async () => {
  const { buildShareLink, parseShareFragment } = await import('../src/utils/shareLink.ts');
  const link = buildShareLink('https://example.test/add/', {
    name: 'Nova Market & Co',
    code: '2900041183725',
    format: 'ean13',
    categoryKey: 'supermarket',
    color: '#10b981',
  });
  assert.ok(link.startsWith('https://example.test/add/#v=1&'));
  assert.deepEqual(parseShareFragment(link), {
    mode: 'shared',
    name: 'Nova Market & Co',
    code: '2900041183725',
    format: 'ean13',
    categoryId: 'cat_supermarket',
    color: '#10B981',
  });
  // Number-only card, custom category not shared.
  const plain = buildShareLink('https://x/', {
    name: 'Klinika',
    code: '1234 5678',
    format: null,
    categoryKey: null,
    color: null,
  });
  assert.deepEqual(parseShareFragment(plain), { mode: 'shared', name: 'Klinika', code: '1234 5678', numberOnly: '1' });
  // Junk is rejected or cleaned.
  assert.equal(parseShareFragment('#n=&c=1'), null);
  assert.equal(parseShareFragment('n=A&c=1&k=../x&col=zz&f=<b>')?.categoryId, undefined);
});

test('native intent routes a shared-card link to the filled form', async () => {
  const { parseShareFragment } = await import('../src/utils/shareLink.ts');
  const path = 'foltiva://add/shared?v=1&n=Lumen&c=123456789&f=qr&k=food';
  const m = /(?:^|\/)add\/shared\?(.*)$/.exec(path);
  assert.ok(m);
  const params = parseShareFragment(m[1]!);
  assert.equal(new URLSearchParams(params!).get('categoryId'), 'cat_food');
});

test('a scanned share QR opens the form; other codes do not', async () => {
  const { buildShareLink, shareParamsFromScan } = await import('../src/utils/shareLink.ts');
  const page = 'https://example.test/add/';
  const link = buildShareLink(page, {
    name: 'Pulse',
    code: 'PF-1',
    format: 'code128',
    categoryKey: 'fitness',
    color: null,
  });
  assert.equal(shareParamsFromScan(link, page)?.categoryId, 'cat_fitness');
  assert.equal(shareParamsFromScan('foltiva://add/shared?n=A&c=1', page)?.name, 'A');
  assert.equal(shareParamsFromScan('2900041183725', page), null);
  assert.equal(shareParamsFromScan('https://example.test/other#n=A&c=1', page), null);
  const old = buildShareLink('https://old.test/add/', { name: 'Old', code: '1', format: 'code128', categoryKey: null, color: null });
  assert.equal(shareParamsFromScan(old, [page, 'https://old.test/add/'])?.name, 'Old');
  assert.equal(shareParamsFromScan(old, page), null);
});
