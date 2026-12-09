import { scanFromURLAsync } from 'expo-camera';
import { Platform } from 'react-native';

import { ImageCodeReader } from '../../modules/image-code-reader';
import type { BarcodeFormat } from '@/types';
import { guessCardName } from '@/utils/guessCardName';
import { fromScannerType } from './barcodeService';

export interface DetectedCode {
  format: BarcodeFormat;
  value: string;
}

export interface ImageCardAnalysis {
  code: DetectedCode | null;
  /** Card / store name read from the printed text, when it can be recognised. */
  name: string | null;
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
    return { code, name: guessCardName(result.lines, code ? [code.value] : []) };
  }
  return { code: await detectCodeInImage(uri), name: null };
};
