import assert from 'node:assert/strict';
import { test } from 'node:test';

import { strToU8, zipSync } from 'fflate';

import { parsePassColor, parsePassJson, readPkpass } from '../src/utils/pkpass.ts';

const storeCard = {
  formatVersion: 1,
  organizationName: 'Araz Supermarket',
  logoText: 'Araz',
  description: 'Araz bonus card',
  backgroundColor: 'rgb(200, 16, 46)',
  barcodes: [{ message: '2900010482136', format: 'PKBarcodeFormatCode128', messageEncoding: 'iso-8859-1' }],
  storeCard: {},
};

test('a store card pass gives code, name, color and issuer texts', () => {
  const r = parsePassJson(storeCard);
  assert.ok(r.ok);
  assert.deepEqual(r.pass, {
    name: 'Araz',
    code: { format: 'code128', value: '2900010482136' },
    color: '#C8102E',
    texts: ['Araz', 'Araz Supermarket', 'Araz bonus card'],
  });
});

test('legacy barcode, other formats and the name fallback', () => {
  const r = parsePassJson({
    organizationName: 'Coffee Club',
    barcode: { message: 'MEMBER-42', format: 'PKBarcodeFormatQR' },
  });
  assert.ok(r.ok);
  assert.equal(r.pass.name, 'Coffee Club');
  assert.deepEqual(r.pass.code, { format: 'qr', value: 'MEMBER-42' });
  assert.equal(r.pass.color, null);

  const pdf = parsePassJson({ description: 'Gym', barcodes: [{ message: 'X1', format: 'PKBarcodeFormatPDF417' }] });
  assert.ok(pdf.ok);
  assert.equal(pdf.pass.code.format, 'pdf417');
  assert.equal(pdf.pass.name, 'Gym');
});

test('a pass without a usable code is refused', () => {
  assert.deepEqual(parsePassJson({ organizationName: 'X' }), { ok: false, error: 'noCode' });
  assert.deepEqual(parsePassJson({ barcodes: [{ message: '', format: 'PKBarcodeFormatQR' }] }), {
    ok: false,
    error: 'noCode',
  });
  assert.deepEqual(parsePassJson('nope'), { ok: false, error: 'invalid' });
});

test('colors in rgb() and hex forms', () => {
  assert.equal(parsePassColor('rgb(0,0,0)'), '#000000');
  assert.equal(parsePassColor('rgba(255, 128, 0, 1)'), '#FF8000');
  assert.equal(parsePassColor('#abc'), '#AABBCC');
  assert.equal(parsePassColor('blue'), null);
});

test('readPkpass unzips the archive and reads pass.json', () => {
  const zip = zipSync({
    'pass.json': strToU8('﻿' + JSON.stringify(storeCard)),
    'logo.png': new Uint8Array([1, 2, 3]),
  });
  const r = readPkpass(zip);
  assert.ok(r.ok);
  assert.equal(r.pass.code.value, '2900010482136');
  assert.deepEqual(readPkpass(new Uint8Array([1, 2, 3])), { ok: false, error: 'invalid' });
  assert.deepEqual(readPkpass(zipSync({ 'other.json': strToU8('{}') })), { ok: false, error: 'invalid' });
});
