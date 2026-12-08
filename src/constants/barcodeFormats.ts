import type { BarcodeFormat, BarcodeKind } from '@/types';

export interface BarcodeFormatInfo {
  id: BarcodeFormat;
  label: string;
  kind: BarcodeKind;
  /** bwip-js encoder id */
  bcid: string;
  /** Short helper hint for the input field (translated via i18n key). */
  hintKey: string;
  numeric: boolean;
  /** Formats offered in the manual-entry picker. Others are kept when scanned. */
  common: boolean;
}

export const BARCODE_FORMATS: readonly BarcodeFormatInfo[] = [
  {
    id: 'qr',
    label: 'QR Code',
    kind: 'matrix',
    bcid: 'qrcode',
    hintKey: 'format.hint.qr',
    numeric: false,
    common: true,
  },
  {
    id: 'code128',
    label: 'Code 128',
    kind: 'linear',
    bcid: 'code128',
    hintKey: 'format.hint.code128',
    numeric: false,
    common: true,
  },
  {
    id: 'ean13',
    label: 'EAN-13',
    kind: 'linear',
    bcid: 'ean13',
    hintKey: 'format.hint.ean13',
    numeric: true,
    common: true,
  },
  {
    id: 'ean8',
    label: 'EAN-8',
    kind: 'linear',
    bcid: 'ean8',
    hintKey: 'format.hint.ean8',
    numeric: true,
    common: true,
  },
  {
    id: 'upc_a',
    label: 'UPC-A',
    kind: 'linear',
    bcid: 'upca',
    hintKey: 'format.hint.upc_a',
    numeric: true,
    common: true,
  },
  {
    id: 'upc_e',
    label: 'UPC-E',
    kind: 'linear',
    bcid: 'upce',
    hintKey: 'format.hint.upc_e',
    numeric: true,
    common: true,
  },
  {
    id: 'code39',
    label: 'Code 39',
    kind: 'linear',
    bcid: 'code39',
    hintKey: 'format.hint.code39',
    numeric: false,
    common: true,
  },
  {
    id: 'code93',
    label: 'Code 93',
    kind: 'linear',
    bcid: 'code93',
    hintKey: 'format.hint.code93',
    numeric: false,
    common: false,
  },
  {
    id: 'itf14',
    label: 'ITF-14',
    kind: 'linear',
    bcid: 'itf14',
    hintKey: 'format.hint.itf14',
    numeric: true,
    common: false,
  },
  {
    id: 'itf',
    label: 'Interleaved 2 of 5',
    kind: 'linear',
    bcid: 'interleaved2of5',
    hintKey: 'format.hint.itf',
    numeric: true,
    common: false,
  },
  {
    id: 'codabar',
    label: 'Codabar',
    kind: 'linear',
    bcid: 'rationalizedCodabar',
    hintKey: 'format.hint.codabar',
    numeric: false,
    common: false,
  },
  {
    id: 'pdf417',
    label: 'PDF417',
    kind: 'matrix',
    bcid: 'pdf417',
    hintKey: 'format.hint.pdf417',
    numeric: false,
    common: false,
  },
  {
    id: 'aztec',
    label: 'Aztec',
    kind: 'matrix',
    bcid: 'azteccode',
    hintKey: 'format.hint.aztec',
    numeric: false,
    common: false,
  },
  {
    id: 'datamatrix',
    label: 'Data Matrix',
    kind: 'matrix',
    bcid: 'datamatrix',
    hintKey: 'format.hint.datamatrix',
    numeric: false,
    common: false,
  },
];

export const FORMAT_BY_ID: Record<BarcodeFormat, BarcodeFormatInfo> = Object.fromEntries(
  BARCODE_FORMATS.map((f) => [f.id, f]),
) as Record<BarcodeFormat, BarcodeFormatInfo>;

export const isBarcodeFormat = (value: unknown): value is BarcodeFormat =>
  typeof value === 'string' && value in FORMAT_BY_ID;
