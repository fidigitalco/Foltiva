import { scanFromURLAsync } from 'expo-camera';
import { Platform } from 'react-native';

import type { BarcodeFormat } from '@/types';
import { fromScannerType } from './barcodeService';

export interface DetectedCode {
  format: BarcodeFormat;
  value: string;
}

/**
 * Whether still-image decoding can find linear barcodes on this platform.
 * expo-camera's `scanFromURLAsync` uses ML Kit on Android (all formats) but
 * CIDetector on iOS, which only recognises QR codes.
 */
export const imageScanSupportsLinear = Platform.OS === 'android';

export const detectCodeInImage = async (uri: string): Promise<DetectedCode | null> => {
  const results = await scanFromURLAsync(uri);
  for (const result of results) {
    if (!result.data) continue;
    const mapped = fromScannerType(String(result.type), result.data);
    if (mapped) return mapped;
  }
  return null;
};
