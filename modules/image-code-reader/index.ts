import { requireOptionalNativeModule } from 'expo';

export interface ImageTextLine {
  text: string;
  confidence: number;
  /** Other possible readings of the same line. */
  alternatives?: string[];
  height: number;
  top: number;
  left?: number;
  right?: number;
  /** Tilt of the printed line: Δy per Δx, y measured downwards (receipts only). */
  slope?: number;
}

export interface ImageAnalysis {
  codes: { type: string; data: string; area: number }[];
  /** Text on the card (or on the whole photo when no card outline was found). */
  lines: ImageTextLine[];
  /** Text on the whole photo. */
  allLines?: ImageTextLine[];
  /** True when the card's outline was found; text and color then come from the card only. */
  cardFound?: boolean;
  /** The card's main color as #RRGGBB. */
  color?: string;
}

export interface ReceiptReading {
  lines: ImageTextLine[];
  codes: string[];
}

interface ImageCodeReaderNative {
  /** True when the system document scanner is available (iOS 13+ with a camera). */
  canScanDocuments?: boolean;
  /** Opens the system document scanner; resolves with a temporary JPEG, or null if cancelled. */
  scanDocumentAsync(): Promise<string | null>;
  analyzeAsync(uri: string): Promise<ImageAnalysis>;
  readReceiptAsync(uri: string): Promise<ReceiptReading>;
}

/** Null in Expo Go and on platforms without the native module (callers fall back to expo-camera). */
export const ImageCodeReader = requireOptionalNativeModule<ImageCodeReaderNative>('ImageCodeReader');
