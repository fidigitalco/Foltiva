/**
 * Finds the printed card number on a loyalty card that has no barcode (e.g. "1234 5678 9012 3456"),
 * from text read on its photo. Pure and dependency-free so it runs in plain Node tests.
 */

export interface NumberLine {
  text: string;
  confidence: number;
  alternatives?: string[];
  /** Line height as a fraction of the image height. */
  height: number;
}

const MIN_DIGITS = 8;
const MAX_DIGITS = 19;

/** OCR often reads these letters in place of digits inside a number. */
const DIGIT_LOOKALIKES: Record<string, string> = { O: '0', o: '0', D: '0', I: '1', l: '1', '|': '1', S: '5', B: '8' };

/** A run of digit groups separated by single spaces, dashes or dots: "1234 5678", "12-34-56". */
const NUMBER_RUN = /\d[\dOoDIl|SB]*(?:[ \-.]\d[\dOoDIl|SB]*)*/g;

/** Dates such as 12.03.2025 or 2025-03-12, and times, are never card numbers. */
const DATE_LIKE = /^(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})$/;

const toDigits = (run: string) =>
  run
    .split('')
    .map((ch) => DIGIT_LOOKALIKES[ch] ?? ch)
    .join('')
    .replace(/\D/g, '');

/** Candidate numbers on one line of text. */
const candidates = (text: string): string[] => {
  const out: string[] = [];
  for (const match of text.matchAll(NUMBER_RUN)) {
    const run = match[0].trim();
    const before = text.slice(0, match.index).trimEnd();
    // Phone numbers: "+994 50 …", "(012) …", "Tel: 050 …".
    if (before.endsWith('+') || before.endsWith('(') || /(tel|phone|тел|mob)[.:]?$/i.test(before)) continue;
    if (DATE_LIKE.test(run)) continue;
    const digits = toDigits(run);
    if (digits.length < MIN_DIGITS || digits.length > MAX_DIGITS) continue;
    // A number that is mostly letters read as digits is a word, not a number.
    if ((run.match(/\d/g)?.length ?? 0) < digits.length * 0.75) continue;
    out.push(digits);
  }
  return out;
};

/**
 * The most likely card number: the longest digit run, then the one printed largest, then the most
 * confident. Null when no line holds 8–19 digits.
 */
export const extractCardNumber = (lines: readonly NumberLine[]): string | null => {
  let best: { digits: string; score: number } | null = null;
  for (const line of lines) {
    for (const text of [line.text, ...(line.alternatives ?? [])]) {
      for (const digits of candidates(text)) {
        // Length matters most; 16 digits (the common printed-card length) gets a small bonus.
        const score = digits.length * 10 + (digits.length === 16 ? 5 : 0) + line.height * 100 + line.confidence;
        if (!best || score > best.score) best = { digits, score };
      }
    }
  }
  return best?.digits ?? null;
};

/** Luhn checksum, used by bank cards (and some loyalty cards). */
export const passesLuhn = (digits: string): boolean => {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i]!;
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
};

/**
 * True when a number looks like a bank (payment) card: 15–16 digits, a payment-network prefix
 * (Visa 4, Mastercard 2/5, Amex 3, Discover/UnionPay 6) and a valid Luhn checksum. Used only to warn
 * the user: loyalty cards sometimes match too, so it never blocks saving.
 */
export const looksLikePaymentCard = (value: string): boolean => {
  const digits = value.replace(/[\s-]/g, '');
  if (!/^\d{15,16}$/.test(digits)) return false;
  if (!/^[23456]/.test(digits)) return false;
  return passesLuhn(digits);
};
