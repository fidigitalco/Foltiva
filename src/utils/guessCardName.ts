export interface TextLine {
  text: string;
  confidence: number;
  /** Line height as a fraction of the image height (bigger text → bigger value). */
  height: number;
  /** Distance of the line's top edge from the top of the image, 0–1. */
  top: number;
}

/** Words that describe the card rather than name it ("BONUS CARD" alone isn't a useful name). */
const GENERIC = new Set([
  'card',
  'cards',
  'bonus',
  'bonus card',
  'loyalty',
  'loyalty card',
  'member',
  'membership',
  'club',
  'club card',
  'gift card',
  'discount',
  'kart',
  'bonus kart',
  'карта',
  'бонусная карта',
]);

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

const looksLikeName = (text: string, codes: readonly string[]): boolean => {
  if (text.length < 2 || text.length > 32) return false;
  const letters = (text.match(/\p{L}/gu) ?? []).length;
  const digits = (text.match(/\d/g) ?? []).length;
  if (letters < 2 || digits > letters) return false;
  if (/@|www\.|https?:|\.(com|az|ru|net|org)\b/i.test(text)) return false;
  if (GENERIC.has(text.toLowerCase())) return false;
  const compact = text.replace(/\s/g, '');
  return !codes.some((c) => c.length > 3 && (compact.includes(c) || c.includes(compact)));
};

/** "BRAVO" → "Bravo"; mixed-case names are kept as printed. */
const tidyCase = (text: string): string =>
  text === text.toUpperCase() && text.length > 3
    ? text.toLowerCase().replace(/(^|[\s\-&/.])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    : text;

/**
 * Picks the most likely card / store name from text recognised on the card:
 * the largest, most confident printed line, slightly preferring lines near the top,
 * ignoring numbers, the barcode digits, web addresses and generic words.
 */
export const guessCardName = (lines: readonly TextLine[], codes: readonly string[] = []): string | null => {
  let best: { text: string; score: number } | null = null;
  for (const line of lines) {
    const text = clean(line.text);
    if (line.confidence < 0.3 || !looksLikeName(text, codes)) continue;
    const score = line.height * line.confidence * (1 + 0.3 * (1 - Math.min(1, Math.max(0, line.top))));
    if (!best || score > best.score) best = { text, score };
  }
  return best ? tidyCase(best.text).slice(0, 40) : null;
};
