import type { Card } from '@/types';

/** Codes compared without spaces and case, so "2900 0104" and "29000104" are the same card. */
export const codeKey = (value: string): string => value.replace(/\s+/g, '').toUpperCase();

/** The card that already carries this code, if any (optionally ignoring the card being edited). */
export const findCardWithCode = (
  cards: readonly Pick<Card, 'id' | 'barcodeValue'>[],
  value: string | null | undefined,
  exceptId?: string,
): string | null => {
  if (!value) return null;
  const key = codeKey(value);
  if (!key) return null;
  return cards.find((c) => c.id !== exceptId && c.barcodeValue && codeKey(c.barcodeValue) === key)?.id ?? null;
};
