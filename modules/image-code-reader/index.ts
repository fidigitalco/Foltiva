import { requireOptionalNativeModule } from 'expo';

export interface ImageAnalysis {
  codes: { type: string; data: string; area: number }[];
  lines: { text: string; confidence: number; height: number; top: number }[];
}

interface ImageCodeReaderNative {
  analyzeAsync(uri: string): Promise<ImageAnalysis>;
}

/** Null in Expo Go and on platforms without the native module (callers fall back to expo-camera). */
export const ImageCodeReader = requireOptionalNativeModule<ImageCodeReaderNative>('ImageCodeReader');
