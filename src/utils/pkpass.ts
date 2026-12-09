import { strFromU8, unzipSync } from 'fflate';

import type { BarcodeFormat } from '@/types';

/**
 * Reads an Apple Wallet pass (.pkpass). A pass is a ZIP archive; only its `pass.json` is read,
 * for the code, the name and the background color. Images and the signature are ignored, and
 * nothing from the file is kept except the card the user saves.
 */

export interface WalletPass {
  name: string | null;
  code: { format: BarcodeFormat; value: string };
  /** #RRGGBB, when the pass sets a background color. */
  color: string | null;
  /** Texts that describe the issuer, for brand / category recognition. */
  texts: string[];
}

export type PassResult = { ok: true; pass: WalletPass } | { ok: false; error: 'invalid' | 'noCode' };

const FORMATS: Record<string, BarcodeFormat> = {
  PKBarcodeFormatQR: 'qr',
  PKBarcodeFormatPDF417: 'pdf417',
  PKBarcodeFormatAztec: 'aztec',
  PKBarcodeFormatCode128: 'code128',
};

const str = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const s = value.replace(/\s+/g, ' ').trim();
  return s.length > 0 ? s : null;
};

const hex2 = (n: number) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');

/** "rgb(12, 34, 56)" or "#0c2238" / "#abc" → "#0C2238". */
export const parsePassColor = (value: unknown): string | null => {
  const s = str(value);
  if (!s) return null;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(s);
  if (rgb) return `#${hex2(+rgb[1]!)}${hex2(+rgb[2]!)}${hex2(+rgb[3]!)}`.toUpperCase();
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(s);
  if (!hex) return null;
  const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join('') : hex[1]!;
  return `#${h}`.toUpperCase();
};

interface PassBarcode {
  message?: unknown;
  format?: unknown;
}

/** Turns the parsed pass.json into a card, or says why it can't. */
export const parsePassJson = (json: unknown): PassResult => {
  if (!json || typeof json !== 'object') return { ok: false, error: 'invalid' };
  const pass = json as Record<string, unknown>;

  // `barcodes` (iOS 9+) is preferred; `barcode` is the older single form.
  const list: PassBarcode[] = Array.isArray(pass.barcodes) ? (pass.barcodes as PassBarcode[]) : [];
  if (pass.barcode && typeof pass.barcode === 'object') list.push(pass.barcode as PassBarcode);
  let code: WalletPass['code'] | null = null;
  for (const b of list) {
    const value = typeof b?.message === 'string' ? b.message.trim() : '';
    const format = typeof b?.format === 'string' ? FORMATS[b.format] : undefined;
    if (value && format) {
      code = { format, value };
      break;
    }
  }
  if (!code) return { ok: false, error: 'noCode' };

  const logoText = str(pass.logoText);
  const organization = str(pass.organizationName);
  const description = str(pass.description);
  const name = (logoText ?? organization ?? description)?.slice(0, 40) ?? null;

  return {
    ok: true,
    pass: {
      name,
      code,
      color: parsePassColor(pass.backgroundColor),
      texts: [logoText, organization, description].filter((t): t is string => !!t),
    },
  };
};

/** Unzips a .pkpass and reads its pass.json. */
export const readPkpass = (bytes: Uint8Array): PassResult => {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => f.name === 'pass.json' });
  } catch {
    return { ok: false, error: 'invalid' };
  }
  const raw = files['pass.json'];
  if (!raw) return { ok: false, error: 'invalid' };
  try {
    return parsePassJson(JSON.parse(strFromU8(raw).replace(/^﻿/, '')));
  } catch {
    return { ok: false, error: 'invalid' };
  }
};
