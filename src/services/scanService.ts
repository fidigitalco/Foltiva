import { scanFromURLAsync } from 'expo-camera';
import { Platform } from 'react-native';

import { ImageCodeReader } from '../../modules/image-code-reader';
import type { BarcodeFormat } from '@/types';
import { BUILT_IN_CATEGORIES, OTHER_CATEGORY_ID } from '@/constants/categories';
import { extractCardNumber } from '@/utils/cardNumber';
import { recognizeCard } from '@/utils/cardRecognition';
import { fromScannerType } from './barcodeService';

export interface DetectedCode {
  format: BarcodeFormat;
  value: string;
}

export interface ImageCardAnalysis {
  code: DetectedCode | null;
  /** Card / store name read from the printed text, when it can be recognised. */
  name: string | null;
  /** The card's own main color (#RRGGBB), read from the photo when possible. */
  color: string | null;
  /** Suggested built-in category (Other when nothing points anywhere). */
  categoryId: string;
  /** The printed card number, when the card has no barcode (e.g. "1234 5678 9012 3456"). */
  printedNumber: string | null;
}

/**
 * Whether still-image decoding can find linear barcodes on this platform. iOS uses the app's
 * Vision module (all formats) in real builds; Expo Go only has expo-camera's QR-only detector.
 * Android uses ML Kit through expo-camera (all formats).
 */
export const imageScanSupportsLinear = Platform.OS === 'android' || !!ImageCodeReader;

export const detectCodeInImage = async (uri: string): Promise<DetectedCode | null> => {
  const results = await scanFromURLAsync(uri);
  for (const result of results) {
    if (!result.data) continue;
    const mapped = fromScannerType(String(result.type), result.data);
    if (mapped) return mapped;
  }
  return null;
};

/**
 * Reads a card photo on device: the barcode/QR code and, where supported, the card name from
 * its printed text. The photo is only read, never stored.
 */
/** True when this build can read a card's color and name from a photo (iOS with the native reader). */
export const canReadCardDesign = !!ImageCodeReader;

export const analyzeCardImage = async (uri: string): Promise<ImageCardAnalysis> => {
  if (ImageCodeReader) {
    const result = await ImageCodeReader.analyzeAsync(uri);
    // The largest code in the picture is the card's own code (small ones are often app/website QR codes).
    const codes = [...result.codes].sort((a, b) => b.area - a.area);
    let code: DetectedCode | null = null;
    for (const c of codes) {
      code = fromScannerType(c.type, c.data);
      if (code) break;
    }
    const color = result.color && /^#[0-9A-F]{6}$/i.test(result.color) ? result.color.toUpperCase() : null;
    const printedNumber = code ? null : (extractCardNumber(result.lines) ?? extractCardNumber(result.allLines ?? []));
    const known = [code?.value, printedNumber].filter((v): v is string => !!v);
    const { name, categoryKey } = recognizeCard(result.lines, result.allLines ?? [], known);
    const categoryId = BUILT_IN_CATEGORIES.find((c) => c.key === categoryKey)?.id ?? OTHER_CATEGORY_ID;
    return { code, name, color, categoryId, printedNumber };
  }
  return {
    code: await detectCodeInImage(uri),
    name: null,
    color: null,
    categoryId: OTHER_CATEGORY_ID,
    printedNumber: null,
  };
};

/** Form params for a card read from a photo that has a printed number but no barcode. */
export const numberOnlyFormParams = (analysis: ImageCardAnalysis) => ({
  mode: 'photo',
  numberOnly: '1',
  code: analysis.printedNumber ?? '',
  categoryId: analysis.categoryId,
  ...(analysis.name ? { name: analysis.name } : {}),
  ...(analysis.color ? { color: analysis.color } : {}),
});
