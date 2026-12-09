import { BUILT_IN_CATEGORIES, OTHER_CATEGORY_ID } from '@/constants/categories';
import { DuplicateReceiptError, useReceiptStore } from '@/store/receiptStore';
import { appCurrency, useSettingsStore } from '@/store/settingsStore';
import type { Card, Receipt } from '@/types';
import { guessCategoryKey, matchBrand } from '@/utils/cardRecognition';
import { detectCurrency } from '@/utils/currency';
import { fold, parseReceipt } from '@/utils/receipt';
import { ImageCodeReader } from '../../modules/image-code-reader';
import { deleteTempFile } from './imageService';

/** Default currency until a currency setting exists. */
/** Kept for older call sites; new code uses the app currency from settings. */
export const DEFAULT_CURRENCY = 'AZN';

/** True when this build can read receipts (iOS with the native reader). */
export const canReadReceipts = !!ImageCodeReader;

/** The system document scanner (finds the receipt's edges and straightens it). */
export const canScanDocuments = !!ImageCodeReader?.canScanDocuments;

/** Opens the document scanner. Resolves with a temporary image of the scan, or null if cancelled. */
export const scanDocument = async (): Promise<string | null> =>
  ImageCodeReader ? ImageCodeReader.scanDocumentAsync() : null;

export class ReceiptUnreadableError extends Error {
  constructor() {
    super('receipt-unreadable');
  }
}

const asLines = (texts: readonly string[]) => texts.map((text) => ({ text, confidence: 1, height: 0.1, top: 0 }));

/** The wallet card of the store on the receipt: same brand, or the card's name printed in the header. */
export const findStoreCard = (
  cards: readonly Card[],
  merchant: string | null,
  header: readonly string[],
): Card | null => {
  const brand = matchBrand(asLines([merchant ?? '', ...header]));
  const haystack = ` ${fold([merchant ?? '', ...header].join(' '))} `;
  for (const card of cards) {
    if (card.isDemo) continue;
    const name = fold(card.name).trim();
    if (!name) continue;
    if (brand && fold(brand.name) === name) return card;
    if (name.length >= 3 && haystack.includes(` ${name}`)) return card;
  }
  return null;
};

/**
 * Reads a receipt photo on device and saves it for review: the photo is kept (in the app's own
 * folder), next to the raw OCR result and the automatic reading. Nothing is marked confirmed.
 */
export const scanReceipt = async (photoUri: string, cards: readonly Card[]): Promise<Receipt> => {
  if (!ImageCodeReader) throw new ReceiptUnreadableError();
  const reading = await ImageCodeReader.readReceiptAsync(photoUri);
  const parsed = parseReceipt(reading.lines, reading.codes);
  if (parsed.total === null && parsed.items.length === 0) {
    deleteTempFile(photoUri);
    throw new ReceiptUnreadableError();
  }
  // The same printed receipt again (scanned, photographed or picked from Photos): open the saved one.
  const existing = useReceiptStore.getState().findDuplicate(parsed);
  if (existing) {
    deleteTempFile(photoUri);
    throw new DuplicateReceiptError(existing);
  }

  const card = findStoreCard(cards, parsed.merchant, parsed.headerLines);
  const brand = matchBrand(asLines([parsed.merchant ?? '', ...parsed.headerLines]));
  const categoryKey =
    brand?.category ?? guessCategoryKey(asLines([...parsed.headerLines, ...parsed.items.map((i) => i.name)]));
  const categoryId =
    card?.categoryId ?? BUILT_IN_CATEGORIES.find((c) => c.key === categoryKey)?.id ?? OTHER_CATEGORY_ID;

  // The photo itself isn't kept: what was read from it (the OCR text) is stored instead.
  deleteTempFile(photoUri);
  const imageUri = null;
  return useReceiptStore.getState().addScanned({
    parsed,
    ocr: reading,
    imageUri,
    merchant: brand?.name ?? card?.name ?? parsed.merchant,
    cardId: card?.id ?? null,
    categoryId,
    // The currency printed on the receipt, else the one the app uses.
    currency: detectCurrency(reading.lines.map((l) => l.text)) ?? appCurrency(useSettingsStore.getState()),
  });
};
