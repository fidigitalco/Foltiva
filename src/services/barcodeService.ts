import * as bwipjs from 'bwip-js';

import { FORMAT_BY_ID, isBarcodeFormat } from '@/constants/barcodeFormats';
import type { BarcodeFormat } from '@/types';
import { gs1CheckDigit, hasValidGs1CheckDigit, upcEToUpcABody } from '@/utils/checksum';

export type ValidationErrorKey =
  | 'barcode.error.empty'
  | 'barcode.error.digitsOnly'
  | 'barcode.error.length'
  | 'barcode.error.checkDigit'
  | 'barcode.error.charset'
  | 'barcode.error.upce'
  | 'barcode.error.evenLength'
  | 'barcode.error.tooLong'
  | 'barcode.error.encode';

export type ValidationResult =
  { ok: true; value: string } | { ok: false; errorKey: ValidationErrorKey; params?: Record<string, string | number> };

const MAX_MATRIX_LENGTH = 1200;
const CODE39_CHARS = /^[0-9A-Z\-. $/+%]+$/;
const CODABAR_BODY = /^[0-9\-$:/.+]+$/;

const digitsWithCheck = (raw: string, bodyLen: number): ValidationResult => {
  if (!/^\d+$/.test(raw)) return { ok: false, errorKey: 'barcode.error.digitsOnly' };
  if (raw.length === bodyLen) return { ok: true, value: `${raw}${gs1CheckDigit(raw)}` };
  if (raw.length === bodyLen + 1) {
    return hasValidGs1CheckDigit(raw) ? { ok: true, value: raw } : { ok: false, errorKey: 'barcode.error.checkDigit' };
  }
  return { ok: false, errorKey: 'barcode.error.length', params: { a: bodyLen, b: bodyLen + 1 } };
};

/**
 * Validates and canonicalises user/scanner input for a symbology.
 * Numeric GS1 codes get their check digit appended when omitted, and rejected when wrong,
 * so what we store is exactly what we can render as a scannable barcode.
 */
export const normalizeBarcodeValue = (format: BarcodeFormat, input: string): ValidationResult => {
  const raw = input.trim();
  if (!raw) return { ok: false, errorKey: 'barcode.error.empty' };
  const compact = raw.replace(/[\s-]/g, '');

  switch (format) {
    case 'ean13':
      return digitsWithCheck(compact, 12);
    case 'ean8':
      return digitsWithCheck(compact, 7);
    case 'upc_a':
      return digitsWithCheck(compact, 11);
    case 'itf14':
      return digitsWithCheck(compact, 13);
    case 'upc_e': {
      if (!/^\d+$/.test(compact)) return { ok: false, errorKey: 'barcode.error.digitsOnly' };
      if (compact.length !== 7 && compact.length !== 8) {
        return { ok: false, errorKey: 'barcode.error.length', params: { a: 7, b: 8 } };
      }
      const body = upcEToUpcABody(compact);
      if (!body) return { ok: false, errorKey: 'barcode.error.upce' };
      const check = gs1CheckDigit(body);
      if (compact.length === 7) return { ok: true, value: `${compact}${check}` };
      return Number(compact[7]) === check
        ? { ok: true, value: compact }
        : { ok: false, errorKey: 'barcode.error.checkDigit' };
    }
    case 'itf': {
      if (!/^\d+$/.test(compact)) return { ok: false, errorKey: 'barcode.error.digitsOnly' };
      if (compact.length % 2 !== 0) return { ok: false, errorKey: 'barcode.error.evenLength' };
      return { ok: true, value: compact };
    }
    case 'code39':
    case 'code93': {
      const upper = raw.toUpperCase();
      if (!CODE39_CHARS.test(upper)) return { ok: false, errorKey: 'barcode.error.charset' };
      if (upper.length > 80) return { ok: false, errorKey: 'barcode.error.tooLong' };
      return { ok: true, value: upper };
    }
    case 'codabar': {
      const upper = raw.toUpperCase().replace(/\s/g, '');
      const body = /^[A-D].*[A-D]$/.test(upper) && upper.length > 2 ? upper.slice(1, -1) : upper;
      if (!CODABAR_BODY.test(body)) return { ok: false, errorKey: 'barcode.error.charset' };
      return { ok: true, value: upper };
    }
    case 'code128': {
      // Printable ASCII only: guarantees an unambiguous Code Set A/B/C encoding.
      if (!/^[\x20-\x7E]+$/.test(raw)) return { ok: false, errorKey: 'barcode.error.charset' };
      if (raw.length > 80) return { ok: false, errorKey: 'barcode.error.tooLong' };
      return { ok: true, value: raw };
    }
    case 'qr':
    case 'aztec':
    case 'datamatrix':
    case 'pdf417': {
      if (raw.length > MAX_MATRIX_LENGTH) return { ok: false, errorKey: 'barcode.error.tooLong' };
      return { ok: true, value: input.replace(/^\s+|\s+$/g, '') };
    }
    default:
      return { ok: false, errorKey: 'barcode.error.encode' };
  }
};

/** bwip-js consumes a byte string; encode non-Latin-1 text as UTF-8 so any reader can decode it. */
const toByteString = (text: string): string => {
  // eslint-disable-next-line no-control-regex
  if (/^[\x00-\xFF]*$/.test(text)) return text;
  const bytes = new TextEncoder().encode(text);
  let out = '';
  bytes.forEach((b) => {
    out += String.fromCharCode(b);
  });
  return out;
};

const encoderText = (format: BarcodeFormat, value: string): string => {
  if (format === 'codabar' && !/^[A-D].*[A-D]$/.test(value)) return `A${value}A`;
  return FORMAT_BY_ID[format].kind === 'matrix' ? toByteString(value) : value;
};

export interface RenderedBarcode {
  svg: string;
  width: number;
  height: number;
  kind: 'linear' | 'matrix';
}

const cache = new Map<string, RenderedBarcode>();

/**
 * Encodes a value into a real, standards-compliant barcode SVG (black on transparent).
 * Callers are responsible for the white background and quiet zone.
 * Throws if the value cannot be encoded in the symbology.
 */
export const renderBarcodeSvg = (format: BarcodeFormat, value: string): RenderedBarcode => {
  const key = `${format}\u0000${value}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const info = FORMAT_BY_ID[format];
  const options: bwipjs.RenderOptions & Record<string, unknown> = {
    bcid: info.bcid,
    text: encoderText(format, value),
    scale: 3,
    padding: 0,
  };
  if (info.kind === 'linear') {
    options.height = 18;
    if (format === 'code39' || format === 'code93') options.includecheck = format === 'code93';
  }
  if (format === 'qr') options.eclevel = 'M';
  if (format === 'pdf417') options.columns = 4;
  if (format === 'aztec' || format === 'qr' || format === 'datamatrix' || format === 'pdf417') {
    // Text was already converted to a UTF-8 byte string.
    options.binarytext = true;
  }

  const svg = bwipjs.toSVG(options);
  const match = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  const width = match ? Number(match[1]) : 100;
  const height = match ? Number(match[2]) : 100;
  const result: RenderedBarcode = { svg, width, height, kind: info.kind };
  if (cache.size > 64) cache.clear();
  cache.set(key, result);
  return result;
};

export const canRender = (format: BarcodeFormat | null, value: string | null): boolean => {
  if (!format || !value) return false;
  try {
    renderBarcodeSvg(format, value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Maps a scanner result type (expo-camera) to our format, fixing known platform quirks.
 * iOS reports UPC-A as EAN-13 and strips the leading zero, leaving 12 digits.
 */
export const fromScannerType = (type: string, data: string): { format: BarcodeFormat; value: string } | null => {
  const t = type
    .toLowerCase()
    .replace(/^org\.(iso|gs1|ansi)\./, '')
    .replace(/[^a-z0-9_]/g, '');
  const map: Record<string, BarcodeFormat> = {
    qr: 'qr',
    qrcode: 'qr',
    ean13: 'ean13',
    ean8: 'ean8',
    upc_a: 'upc_a',
    upca: 'upc_a',
    upc_e: 'upc_e',
    upce: 'upc_e',
    code128: 'code128',
    code39: 'code39',
    code39mod43: 'code39',
    code93: 'code93',
    itf14: 'itf14',
    interleaved2of5: 'itf',
    itf: 'itf',
    codabar: 'codabar',
    pdf417: 'pdf417',
    aztec: 'aztec',
    datamatrix: 'datamatrix',
  };
  let format = map[t];
  if (!format) {
    // Some Android builds report numeric ML Kit constants.
    const numeric: Record<string, BarcodeFormat> = {
      '1': 'code128',
      '2': 'code39',
      '4': 'code93',
      '8': 'codabar',
      '16': 'datamatrix',
      '32': 'ean13',
      '64': 'ean8',
      '128': 'itf',
      '256': 'qr',
      '512': 'upc_a',
      '1024': 'upc_e',
      '2048': 'pdf417',
      '4096': 'aztec',
    };
    format = numeric[t];
  }
  if (!format) return null;
  let value = data;
  if (format === 'ean13' && /^\d{12}$/.test(value)) format = 'upc_a';
  if (format === 'itf' && /^\d{14}$/.test(value) && hasValidGs1CheckDigit(value)) format = 'itf14';
  const normalized = normalizeBarcodeValue(format, value);
  if (normalized.ok) value = normalized.value;
  return { format, value };
};

export const parseFormat = (value: unknown): BarcodeFormat | null => (isBarcodeFormat(value) ? value : null);
