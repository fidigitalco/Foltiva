import { withCurrency } from './currency.ts';

/**
 * Parses a balance typed by the user. Accepts spaces as thousand separators and either
 * "," or "." as the decimal mark ("1 250,50", "1250.5"). Returns null for anything else.
 */
export const parseAmount = (text: string): number | null => {
  const cleaned = text.replace(/[\s  ']/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null;
};

export const formatAmount = (n: number, locale: string): string => {
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  } catch {
    return String(Math.round(n * 100) / 100);
  }
};

/** "1 250 bonus", "45,50 ₼" — the unit follows the number. */
export const formatBalance = (n: number, unit: string | null, locale: string): string =>
  unit ? `${formatAmount(n, locale)} ${unit}` : formatAmount(n, locale);

/** Signed change for history rows: "+250", "−40". */
export const formatDelta = (delta: number, locale: string): string =>
  `${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${formatAmount(Math.abs(delta), locale)}`;

/** Amount as editable text (no grouping), e.g. 1250.5 → "1250.5". */
export const amountToInput = (n: number | null): string => (n === null ? '' : String(n));

/** Money with two decimals and the currency sign in front: "₼2.30". */
export const formatMoney = (n: number, currency: string, locale: string): string => {
  let body: string;
  try {
    body = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n));
  } catch {
    body = Math.abs(n).toFixed(2);
  }
  return withCurrency(body, n < 0, currency);
};
