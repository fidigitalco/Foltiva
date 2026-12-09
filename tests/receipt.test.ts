import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupRows, parseFiscalId, parseReceipt, productKey, sameReceipt } from '../src/utils/receipt.ts';

/** Builds OCR lines from printed rows: each row is [left text, ...right-hand columns]. */
const receipt = (rows: string[][]) =>
  rows.flatMap((cols, r) =>
    cols.map((text, c) => ({
      text,
      confidence: 0.9,
      top: 0.05 + r * 0.04,
      height: 0.025,
      left: c === 0 ? 0.05 : 0.45 + c * 0.2,
      right: c === 0 ? 0.4 : 0.6 + c * 0.2,
    })),
  );

const AZ = [
  ['Bazarstore'],
  ['"Bazarstore" MMC'],
  ['VÖEN: 1234567891'],
  ['Tarix: 12.03.2025 Saat: 18:42'],
  ['Süd Atena 1L', '1.000 x 2.30', '2.30'],
  ['Çörək ağ', '2 x 0.60', '1.20'],
  ['Pomidor'],
  ['0.850 kq x 3.20', '2.72'],
  ['Endirim', '-0.20'],
  ['Cəmi:', '6.02'],
  ['ƏDV 18%:', '0.92'],
  ['Nağd:', '10.00'],
  ['Qalıq:', '3.98'],
];

test('Azerbaijani supermarket receipt: merchant, tax id, date, items, total, consistency', () => {
  const r = parseReceipt(receipt(AZ), ['https://monitoring.e-kassa.gov.az/#/index?doc=5Nq7aB2cXk9']);
  assert.equal(r.merchant, 'Bazarstore');
  assert.equal(r.taxId, '1234567891');
  assert.equal(r.purchasedAt, new Date(2025, 2, 12, 18, 42).getTime());
  assert.equal(r.total, 6.02);
  assert.equal(r.fiscalId, '5Nq7aB2cXk9');
  assert.deepEqual(
    r.items.map((i) => [i.name, i.quantity, i.unitPrice, i.total]),
    [
      ['Süd Atena 1L', 1, 2.3, 2.3],
      ['Çörək ağ', 2, 0.6, 1.2],
      ['Pomidor', 0.85, 3.2, 2.72],
      ['Endirim', 1, null, -0.2],
    ],
  );
  assert.equal(r.items[2]!.unit, 'kg');
  assert.equal(r.consistent, true);
});

test('the same receipt read without Azerbaijani letters (as iOS OCR returns it)', () => {
  const ascii = AZ.map((row) =>
    row.map((t) =>
      t
        .replace(/ə/g, 'e')
        .replace(/Ə/g, 'E')
        .replace(/ö/g, 'o')
        .replace(/Ö/g, 'O')
        .replace(/ü/g, 'u')
        .replace(/ç/g, 'c')
        .replace(/Ç/g, 'C')
        .replace(/ğ/g, 'g')
        .replace(/ı/g, 'i'),
    ),
  );
  const r = parseReceipt(receipt(ascii));
  assert.equal(r.total, 6.02);
  assert.equal(r.items.length, 4);
  assert.equal(r.consistent, true);
});

test('Russian café receipt', () => {
  const r = parseReceipt(
    receipt([
      ['ООО «Вкусно»'],
      ['ИНН 7701234567'],
      ['Кассовый чек'],
      ['05.02.2025 13:10'],
      ['Капучино 0,3л', '1 x 180,00', '180,00'],
      ['Круассан', '2 шт x 95,00', '190,00'],
      ['ИТОГО', '370,00'],
      ['НДС 20%', '61,67'],
      ['Наличными', '500,00'],
    ]),
  );
  assert.equal(r.merchant, 'Вкусно');
  assert.equal(r.taxId, '7701234567');
  assert.equal(r.total, 370);
  assert.deepEqual(
    r.items.map((i) => [i.name, i.quantity, i.total]),
    [
      ['Капучино 0,3л', 1, 180],
      ['Круассан', 2, 190],
    ],
  );
  assert.equal(r.items[1]!.unit, 'pcs');
  assert.equal(r.consistent, true);
});

test('restaurant receipt with plain prices and a service charge', () => {
  const r = parseReceipt(
    receipt([
      ['Firuze Restoran'],
      ['Tarix 2025-04-01 20:15'],
      ['Plov', '8.50'],
      ['Çay dəsti', '4.00'],
      ['Xidmət haqqı 10%', '1.25'],
      ['Yekun məbləğ', '13.75'],
    ]),
  );
  assert.equal(r.merchant, 'Firuze Restoran');
  assert.equal(r.total, 13.75);
  assert.equal(r.items.length, 3);
  assert.equal(r.purchasedAt, new Date(2025, 3, 1, 20, 15).getTime());
  assert.equal(r.consistent, true);
});

test('a mismatch is reported, not hidden; a receipt without a total still sums items', () => {
  const r = parseReceipt(receipt([['Market'], ['Alma', '3.00'], ['Cəmi', '5.00']]));
  assert.equal(r.total, 5);
  assert.equal(r.consistent, false);
  const noTotal = parseReceipt(receipt([['Market'], ['Alma', '3.00'], ['Armud', '2.50']]));
  assert.equal(noTotal.total, 5.5);
  assert.equal(noTotal.consistent, false);
});

test('rows are rebuilt from separate OCR columns, and words match only at word starts', () => {
  assert.deepEqual(groupRows(receipt([['Pastel boya', '4.20']])), ['Pastel boya 4.20']);
  const r = parseReceipt(receipt([['Market'], ['Pastel boya', '4.20'], ['Cəmi', '4.20']]));
  assert.equal(r.items[0]?.name, 'Pastel boya');
});

test('fiscal id only from e-kassa codes', () => {
  assert.equal(parseFiscalId(['https://example.com/?doc=ABCDEF123']), null);
  assert.equal(parseFiscalId(['https://monitoring.e-kassa.gov.az/#/index?doc=ABCDEF123']), 'ABCDEF123');
});

test('productKey groups the same product across stores and spellings', () => {
  assert.equal(productKey('Süd Atena 1L'), productKey('SUD ATENA 1000 ml'));
  assert.equal(productKey('Pendir 400 q'), productKey('pendir 0.4 kq'));
  assert.equal(productKey('Ayran 2.5% 0,5 l 4760001234567'), 'ayran 0.5l');
});

test('real e-kassa receipt photographed next to a laptop (Tamstore)', async () => {
  const { readFileSync } = await import('node:fs');
  const data = JSON.parse(readFileSync(new URL('./fixtures/tamstore-receipt.json', import.meta.url), 'utf8')) as {
    lines: Parameters<typeof parseReceipt>[0];
    codes: string[];
  };
  const r = parseReceipt(data.lines, data.codes);
  assert.equal(r.merchant, 'Tam Store');
  assert.ok(!r.headerLines.some((l) => /xcode|projects/i.test(l)), 'screen text is not part of the receipt');
  const d = new Date(r.purchasedAt!);
  assert.deepEqual(
    [d.getDate(), d.getMonth() + 1, d.getFullYear(), d.getHours(), d.getMinutes()],
    [9, 12, 2026, 18, 57],
  );
  assert.equal(r.total, 10.49);
  assert.equal(r.items.length, 1);
  assert.match(r.items[0]!.name, /GOYCAY SUD PENDIR CANAQ 1KG/);
  assert.equal(r.items[0]!.quantity, 1);
  assert.equal(r.items[0]!.unit, 'pcs');
  assert.equal(r.items[0]!.total, 10.49);
  assert.equal(r.savings, 2.5);
  assert.equal(r.fiscalId, '7kq6QysmP4r1');
  assert.equal(r.consistent, true);
});

test('real Araz receipt: barcode above each name, tilted photo', async () => {
  const { readFileSync } = await import('node:fs');
  const data = JSON.parse(readFileSync(new URL('./fixtures/araz-receipt.json', import.meta.url), 'utf8')) as {
    lines: Parameters<typeof parseReceipt>[0];
    codes: string[];
  };
  const r = parseReceipt(data.lines, data.codes);
  assert.match(r.merchant ?? '', /^Araz/);
  assert.equal(r.total, 2.4);
  assert.deepEqual(
    r.items.map((i) => [i.name, i.quantity, i.total]),
    [
      ['COCA COLA BANKA 330', 1, 1.4],
      ['ULKER ALBENI CIKOLAT', 1, 1],
    ],
  );
  assert.equal(r.fiscalId, 'Dv66zFTcYtc9');
  assert.equal(r.consistent, true);
  const d = new Date(r.purchasedAt!);
  assert.deepEqual([d.getHours(), d.getMinutes()], [16, 11]);
});

test('real Araz receipt: level photo, ƏDV read as "BDV", another receipt beside it', async () => {
  const { readFileSync } = await import('node:fs');
  const data = JSON.parse(readFileSync(new URL('./fixtures/araz-bdv-receipt.json', import.meta.url), 'utf8')) as {
    lines: Parameters<typeof parseReceipt>[0];
    codes: string[];
  };
  const r = parseReceipt(data.lines, data.codes);
  assert.deepEqual(
    r.items.map((i) => [i.name, i.quantity, i.total]),
    [['TAC RULET CIYELEK 15', 1, 0.99]],
  );
  assert.equal(r.total, 0.99);
  assert.equal(r.consistent, true);
});

test('measured line tilt is used to pair prices with their names', () => {
  // Rows fall 0.02 per unit of x: a price at x≈0.8 sits 0.006 lower than its name at x≈0.2.
  const line = (text: string, top: number, left: number, right: number) => ({
    text,
    confidence: 0.9,
    top: top + 0.02 * ((left + right) / 2 - 0.5),
    height: 0.01,
    left,
    right,
    slope: 0.02,
  });
  const lines = [
    line('Market', 0.1, 0.1, 0.9),
    line('Alma qirmizi', 0.2, 0.05, 0.4),
    line('3.20', 0.2, 0.75, 0.85),
    line('Armud', 0.212, 0.05, 0.4),
    line('2.10', 0.212, 0.75, 0.85),
    line('Cemi', 0.224, 0.05, 0.4),
    line('5.30', 0.224, 0.75, 0.85),
  ];
  const r = parseReceipt(lines);
  assert.deepEqual(
    r.items.map((i) => [i.name, i.total]),
    [
      ['Alma qirmizi', 3.2],
      ['Armud', 2.1],
    ],
  );
  assert.equal(r.total, 5.3);
});

test('the same printed receipt is recognised even when OCR reads the fiscal id differently', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (name: string) => {
    const d = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8')) as {
      lines: Parameters<typeof parseReceipt>[0];
      codes: string[];
    };
    return parseReceipt(d.lines, d.codes);
  };
  const araz = read('araz-receipt');
  const other = read('araz-bdv-receipt');
  const tam = read('tamstore-receipt');
  assert.equal(araz.receiptNo, '46688');
  assert.equal(other.receiptNo, '46690');
  assert.equal(tam.receiptNo, '361223');

  // A second scan of the same receipt with a misread fiscal id.
  assert.equal(sameReceipt(araz, { ...araz, fiscalId: 'Dv66zFTcYtcg' }), true);
  // Fiscal id unread on the second scan, total corrected by the user on the first.
  assert.equal(sameReceipt({ ...araz, total: 2.5 }, { ...araz, fiscalId: null }), true);
  // Same shop, same day, different receipts.
  assert.equal(sameReceipt(araz, { ...other, fiscalId: null }), false);
  assert.equal(sameReceipt(araz, tam), false);
});
