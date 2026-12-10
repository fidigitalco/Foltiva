/**
 * Recognises a loyalty card from text read on its photo: the card / store name and a suggested
 * category. Pure and dependency-free so it runs in plain Node tests.
 *
 * Order of trust: a known brand anywhere in the text (exact name + category), then the largest
 * confident printed line on the card, then on the whole photo. When unsure it returns null
 * rather than a wrong name.
 */

export interface TextLine {
  text: string;
  confidence: number;
  /** Other possible readings of the same line. */
  alternatives?: string[];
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
  // Mostly letters: OCR noise from patterns and logos tends to be full of symbols.
  if (letters / text.replace(/\s/g, '').length < 0.6) return false;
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

/** Below this, recognition is too unsure to put a name on the card. */
const MIN_CONFIDENCE = 0.5;
/** Small print (terms, addresses) is never the name: the line must be at least this tall (share of image height). */
const MIN_HEIGHT = 0.045;

/**
 * Picks the card / store name from text recognised on the card: the largest confident printed
 * line, slightly preferring lines near the top, ignoring numbers, the barcode digits, web
 * addresses, generic words and small print. Returns null rather than guess when unsure, so a
 * wrong name is never saved.
 */
export const guessCardName = (lines: readonly TextLine[], codes: readonly string[] = []): string | null => {
  let best: { text: string; score: number } | null = null;
  for (const line of lines) {
    const text = clean(line.text);
    if (line.confidence < MIN_CONFIDENCE || line.height < MIN_HEIGHT || !looksLikeName(text, codes)) continue;
    const score = line.height * line.height * line.confidence * (1 + 0.3 * (1 - Math.min(1, Math.max(0, line.top))));
    if (!best || score > best.score) best = { text, score };
  }
  return best ? tidyCase(best.text).slice(0, 40) : null;
};

// ── Known brands ─────────────────────────────────────────────────────────────────────────────

/** Built-in category keys (see BUILT_IN_CATEGORIES in constants/categories.ts). */
export type CategoryKey =
  | 'shopping'
  | 'supermarket'
  | 'food'
  | 'fashion'
  | 'beauty'
  | 'pharmacy'
  | 'fitness'
  | 'travel'
  | 'entertainment'
  | 'other';

interface Brand {
  /** Name as the brand writes it. */
  name: string;
  category: CategoryKey;
  /** Extra spellings OCR may return (matched accent- and case-insensitively). */
  aliases?: string[];
}

/** Common loyalty-card brands. Names only; no logos or artwork are bundled. Extend freely. */
export const KNOWN_BRANDS: readonly Brand[] = [
  // Supermarkets
  { name: 'Bravo', category: 'supermarket' },
  { name: 'Araz', category: 'supermarket', aliases: ['araz market', 'araz supermarket'] },
  { name: 'OBA', category: 'supermarket', aliases: ['oba market'] },
  { name: 'Bazarstore', category: 'supermarket', aliases: ['bazar store'] },
  { name: 'Tamstore', category: 'supermarket', aliases: ['tam store'] },
  { name: 'Grandmart', category: 'supermarket', aliases: ['grand mart'] },
  { name: 'Megastore', category: 'supermarket', aliases: ['mega store'] },
  { name: 'Neptun', category: 'supermarket' },
  { name: 'Rahat', category: 'supermarket', aliases: ['rahat market'] },
  { name: 'Al Market', category: 'supermarket', aliases: ['almarket'] },
  { name: 'Bolmart', category: 'supermarket' },
  { name: 'Spar', category: 'supermarket' },
  { name: 'Carrefour', category: 'supermarket' },
  { name: 'Migros', category: 'supermarket' },
  { name: 'BİM', category: 'supermarket', aliases: ['bim'] },
  { name: 'A101', category: 'supermarket' },
  { name: 'ŞOK', category: 'supermarket', aliases: ['sok market'] },
  { name: 'Пятёрочка', category: 'supermarket', aliases: ['пятерочка', 'pyaterochka'] },
  { name: 'Перекрёсток', category: 'supermarket', aliases: ['перекресток', 'perekrestok'] },
  { name: 'Магнит', category: 'supermarket', aliases: ['magnit'] },
  { name: 'Lidl', category: 'supermarket' },
  { name: 'Tesco', category: 'supermarket' },
  // Electronics & general shopping
  { name: 'Kontakt', category: 'shopping', aliases: ['kontakt home'] },
  { name: 'Baku Electronics', category: 'shopping', aliases: ['bakuelectronics'] },
  { name: 'İrşad', category: 'shopping', aliases: ['irsad', 'irshad', 'irsad electronics'] },
  { name: 'Soliton', category: 'shopping' },
  { name: 'MediaMarkt', category: 'shopping', aliases: ['media markt'] },
  { name: 'Teknosa', category: 'shopping' },
  { name: 'IKEA', category: 'shopping' },
  // Fashion
  { name: 'Zara', category: 'fashion' },
  { name: 'LC Waikiki', category: 'fashion', aliases: ['lcwaikiki', 'lc waikiki'] },
  { name: 'Koton', category: 'fashion' },
  { name: 'DeFacto', category: 'fashion', aliases: ['de facto'] },
  { name: 'Mavi', category: 'fashion' },
  { name: 'H&M', category: 'fashion', aliases: ['h & m'] },
  { name: 'Bershka', category: 'fashion' },
  { name: 'Pull&Bear', category: 'fashion', aliases: ['pull & bear', 'pull and bear'] },
  { name: 'Massimo Dutti', category: 'fashion' },
  { name: 'Stradivarius', category: 'fashion' },
  { name: "Colin's", category: 'fashion', aliases: ['colins'] },
  // Beauty
  { name: 'Ideal', category: 'beauty', aliases: ['ideal parfumeriya'] },
  { name: 'Sabina', category: 'beauty' },
  { name: 'Sephora', category: 'beauty' },
  { name: 'Watsons', category: 'beauty' },
  { name: 'Flormar', category: 'beauty' },
  { name: 'Golden Rose', category: 'beauty' },
  // Food & coffee
  { name: 'Starbucks', category: 'food' },
  { name: 'McDonald’s', category: 'food', aliases: ["mcdonald's", 'mcdonalds'] },
  { name: 'KFC', category: 'food' },
  { name: 'Burger King', category: 'food' },
  { name: 'Coffee Moffie', category: 'food' },
  { name: 'Gloria Jean’s', category: 'food', aliases: ["gloria jean's", 'gloria jeans'] },
  { name: 'Costa Coffee', category: 'food' },
  { name: 'Papa John’s', category: 'food', aliases: ["papa john's", 'papa johns'] },
  { name: 'Domino’s', category: 'food', aliases: ["domino's", 'dominos'] },
  // Fitness
  { name: 'Decathlon', category: 'fitness' },
  // Travel
  { name: 'AZAL', category: 'travel', aliases: ['azerbaijan airlines'] },
  { name: 'Miles&Smiles', category: 'travel', aliases: ['miles & smiles', 'miles and smiles'] },
  { name: 'Aeroflot', category: 'travel' },
  // Entertainment
  { name: 'Park Cinema', category: 'entertainment' },
  { name: 'CinemaPlus', category: 'entertainment', aliases: ['cinema plus'] },
  // Fuel (no fuel category yet)
  { name: 'Azpetrol', category: 'other' },
  { name: 'SOCAR', category: 'other' },
  { name: 'Lukoil', category: 'other', aliases: ['лукойл'] },
];

/** Accent- and case-insensitive form with Azerbaijani/Turkish letters folded to ASCII. */
const fold = (value: string): string =>
  value
    .toLocaleLowerCase('en')
    .replace(/[əƏ]/g, 'e')
    .replace(/[ıİI]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[öÖ]/g, 'o')
    .replace(/[üÜ]/g, 'u')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^\p{L}\p{N}&' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const squash = (value: string) => value.replace(/[\s'&]/g, '');

const BRAND_INDEX = KNOWN_BRANDS.flatMap((brand) =>
  [brand.name, ...(brand.aliases ?? [])].map((alias) => ({ brand, alias: fold(alias), compact: squash(fold(alias)) })),
);

/** Readings to look through: every line plus its alternative readings. */
const readings = (lines: readonly TextLine[], minConfidence: number): string[] =>
  lines.filter((l) => l.confidence >= minConfidence).flatMap((l) => [l.text, ...(l.alternatives ?? [])]);

/**
 * Finds a known brand in the text. Short names (≤ 3 letters, e.g. OBA, KFC) must stand as a whole
 * word; longer ones may also match with spaces dropped ("BAKUELECTRONICS"). Longest match wins.
 */
export const matchBrand = (lines: readonly TextLine[]): Brand | null => {
  let best: { brand: Brand; length: number } | null = null;
  for (const raw of readings(lines, 0.2)) {
    const text = ` ${fold(raw)} `;
    const compact = squash(text);
    for (const { brand, alias, compact: aliasCompact } of BRAND_INDEX) {
      const hit = text.includes(` ${alias} `) || (aliasCompact.length >= 5 && compact.includes(aliasCompact));
      if (hit && (!best || alias.length > best.length)) best = { brand, length: alias.length };
    }
  }
  return best?.brand ?? null;
};

// ── Category keywords ────────────────────────────────────────────────────────────────────────

/** Word stems that hint at a category, in the languages the app supports. */
const CATEGORY_KEYWORDS: readonly [CategoryKey, readonly string[]][] = [
  [
    'pharmacy',
    [
      'aptek',
      'pharma',
      'eczane',
      'аптек',
      'apothek',
      'farmac',
      'pharmac',
      'аптеч',
      // Clinics and health: discount cards from clinics, dentists, labs and opticians.
      'klinik',
      'clinic',
      'клиник',
      'dental',
      'dent',
      'stomat',
      'стомат',
      'tibb',
      'medic',
      'медиц',
      'saglam',
      'health',
      'hospital',
      'xestexana',
      'hastane',
      'laborator',
      'лаборатор',
      'optik',
      'optic',
      'оптик',
    ],
  ],
  ['supermarket', ['supermarket', 'market', 'маркет', 'супермаркет', 'hypermarket', 'grocery', 'gida', 'продукт']],
  [
    'food',
    [
      'cafe',
      'kafe',
      'coffee',
      'kofe',
      'кофе',
      'кафе',
      'restoran',
      'restaurant',
      'ресторан',
      'pizza',
      'пицц',
      'burger',
      'bakery',
      'pekarn',
      'пекарн',
      'sushi',
      'суши',
      'doner',
    ],
  ],
  ['beauty', ['beauty', 'salon', 'kosmet', 'cosmet', 'космет', 'parfum', 'perfum', 'парфюм', 'gozellik', 'красот']],
  ['fashion', ['fashion', 'moda', 'мода', 'geyim', 'одежд', 'boutique', 'butik', 'бутик', 'giyim', 'shoes', 'ayaqqab']],
  ['fitness', ['fitness', 'фитнес', 'gym', 'sport', 'спорт', 'yoga', 'йога', 'idman']],
  [
    'travel',
    [
      'airline',
      'airways',
      'hava yollari',
      'avia',
      'авиа',
      'travel',
      'hotel',
      'otel',
      'отел',
      'гостиниц',
      'miles',
      'turizm',
      'tour',
    ],
  ],
  [
    'entertainment',
    ['cinema', 'kino', 'кино', 'theatre', 'teatr', 'театр', 'bowling', 'боулинг', 'concert', 'konsert', 'концерт'],
  ],
  [
    'shopping',
    ['electronic', 'elektron', 'электрон', 'magaza', 'магазин', 'store', 'shop', 'mall', 'home', 'mebel', 'мебел'],
  ],
];

/** Picks the category whose keywords appear most often (earlier categories win ties). */
export const guessCategoryKey = (lines: readonly TextLine[]): CategoryKey | null => {
  const words = readings(lines, 0.3).map(fold).join(' ');
  const padded = ` ${words} `;
  let best: { key: CategoryKey; hits: number } | null = null;
  for (const [key, stems] of CATEGORY_KEYWORDS) {
    // A stem must start a word (so "market" counts in "supermarket" via its own entry, not in "marketing" alone).
    const hits = stems.filter((stem) => padded.includes(` ${stem}`)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { key, hits };
  }
  return best?.key ?? null;
};

// ── Whole card ───────────────────────────────────────────────────────────────────────────────

export interface CardRecognition {
  name: string | null;
  categoryKey: CategoryKey | null;
}

/**
 * @param lines text on the card (or the whole photo when no card outline was found)
 * @param allLines text on the whole photo, used when the card itself gives no name
 * @param codes the scanned code values, which are never taken as the name
 */
export const recognizeCard = (
  lines: readonly TextLine[],
  allLines: readonly TextLine[] = [],
  codes: readonly string[] = [],
): CardRecognition => {
  const brand = matchBrand(lines) ?? matchBrand(allLines);
  if (brand) return { name: brand.name, categoryKey: brand.category };
  return {
    name: guessCardName(lines, codes) ?? guessCardName(allLines, codes),
    categoryKey: guessCategoryKey(lines) ?? guessCategoryKey(allLines),
  };
};

/** Category for a card typed by hand, from its name alone: a known brand first, then keywords. */
export const guessCategoryFromName = (name: string): CategoryKey | null => {
  const text = name.trim();
  if (text.length < 2) return null;
  const line: TextLine = { text, confidence: 1, height: 0.1, top: 0 };
  return matchBrand([line])?.category ?? guessCategoryKey([line]);
};
