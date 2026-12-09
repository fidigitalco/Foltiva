/**
 * Currencies: the symbols shops print, where the symbol goes, and recognising the currency on
 * a receipt. Pure and dependency-free so it runs in plain Node tests.
 */

export interface Currency {
  code: string;
  symbol: string;
  /** "$10.49" rather than "10.49 ₼". */
  prefix?: boolean;
}

/** Common currencies first: the app's languages (AZ, TR, RU, UA, KZ, GE, EU, Arabic) and majors. */
export const CURRENCIES: readonly Currency[] = [
  { code: 'AZN', symbol: '₼' },
  { code: 'TRY', symbol: '₺' },
  { code: 'RUB', symbol: '₽' },
  { code: 'UAH', symbol: '₴' },
  { code: 'KZT', symbol: '₸' },
  { code: 'GEL', symbol: '₾' },
  { code: 'EUR', symbol: '€' },
  { code: 'USD', symbol: '$', prefix: true },
  { code: 'GBP', symbol: '£', prefix: true },
  { code: 'AED', symbol: 'AED' },
  { code: 'SAR', symbol: 'SAR' },
  { code: 'EGP', symbol: 'E£', prefix: true },
  { code: 'BYN', symbol: 'Br' },
  { code: 'UZS', symbol: "so'm" },
  { code: 'KGS', symbol: 'сом' },
  { code: 'AMD', symbol: '֏' },
  { code: 'MDL', symbol: 'L' },
  { code: 'PLN', symbol: 'zł' },
  { code: 'CHF', symbol: 'CHF' },
  { code: 'CAD', symbol: 'CA$', prefix: true },
  { code: 'AUD', symbol: 'A$', prefix: true },
  { code: 'INR', symbol: '₹', prefix: true },
  { code: 'JPY', symbol: '¥', prefix: true },
  { code: 'CNY', symbol: 'CN¥', prefix: true },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));
/** Receipts saved before currencies were codes stored the symbol itself. */
const BY_SYMBOL = new Map(CURRENCIES.map((c) => [c.symbol, c]));

export const currencyOf = (codeOrSymbol: string): Currency =>
  BY_CODE.get(codeOrSymbol.toUpperCase()) ??
  BY_SYMBOL.get(codeOrSymbol) ?? { code: codeOrSymbol, symbol: codeOrSymbol };

export const symbolOf = (codeOrSymbol: string): string => currencyOf(codeOrSymbol).symbol;

/** "10.49 ₼", "$10.49", "−2.50 ₽". `body` is the already localised number. */
export const withCurrency = (body: string, negative: boolean, codeOrSymbol: string): string => {
  const c = currencyOf(codeOrSymbol);
  const sign = negative ? '−' : '';
  return c.prefix ? `${sign}${c.symbol}${body}` : `${sign}${body} ${c.symbol}`;
};

const W = (s: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${s})(?![\\p{L}\\p{N}])`, 'iu');
const SIGNS: readonly [string, RegExp][] = [
  ['AZN', /₼|(?<![\p{L}\p{N}])(?:azn|manat)/iu],
  ['RUB', /₽|(?<![\p{L}\p{N}])(?:руб|rub(?![\p{L}]))/iu],
  ['TRY', /₺|(?<![\p{L}\p{N}])(?:tl|try)(?![\p{L}\p{N}])/iu],
  ['UAH', /₴|(?<![\p{L}\p{N}])(?:грн|uah)/iu],
  ['KZT', /₸|тенге|(?<![\p{L}\p{N}])(?:тг|kzt)(?![\p{L}\p{N}])/iu],
  ['GEL', /₾|ლარ|(?<![\p{L}\p{N}])gel(?![\p{L}\p{N}])/iu],
  ['BYN', W('byn|бел\\.?\\s?руб')],
  ['EUR', /€|(?<![\p{L}\p{N}])eur(?![\p{L}\p{N}])/iu],
  ['GBP', /£|(?<![\p{L}\p{N}])gbp(?![\p{L}\p{N}])/iu],
  ['USD', /\$|(?<![\p{L}\p{N}])usd(?![\p{L}\p{N}])/iu],
  ['AED', W('aed|dhs|درهم')],
  ['SAR', W('sar|ريال')],
];

/** The currency printed on a receipt (the one mentioned most), or null when none is. */
export const detectCurrency = (texts: readonly string[]): string | null => {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const [code, re] of SIGNS) {
      if (re.test(text)) counts.set(code, (counts.get(code) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  for (const [code, n] of counts) if (!best || n > counts.get(best)!) best = code;
  return best;
};
