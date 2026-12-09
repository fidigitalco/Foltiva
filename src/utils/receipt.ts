/**
 * Reads a shop receipt from OCR'd text lines: merchant, tax id, date, total, the individual items
 * and the e-kassa fiscal id. Pure and dependency-free so it runs in plain Node tests.
 *
 * Everything returned here is a *reading*, never a fact: the app stores it next to the raw OCR
 * text and shows it as unconfirmed until the user confirms or corrects it.
 *
 * Built for Azerbaijani (e-kassa) and Russian receipts. iOS text recognition has no Azerbaijani
 * model, so ə/ğ/ı/ö/ü/ş/ç often come back as e/g/i/o/u/s/c: all matching works on folded text.
 */

export interface OcrLine {
  text: string;
  confidence: number;
  /** Fractions of the image (0–1), measured from the top-left. */
  top: number;
  height: number;
  left?: number;
  right?: number;
  /** Tilt of the line as the OCR measured it (Δy per Δx, y downwards), when known. */
  slope?: number;
}

/** How an item is sold, as shops print it: piece, kg, gram, litre, ml, metre, pack, box. */
export type ItemUnit = 'pcs' | 'kg' | 'g' | 'l' | 'ml' | 'm' | 'pack' | 'box';
export const ITEM_UNITS: readonly ItemUnit[] = ['pcs', 'kg', 'g', 'l', 'ml', 'm', 'pack', 'box'];

export interface ParsedItem {
  /** The receipt row(s) the item was read from, as printed. */
  rawText: string;
  name: string;
  quantity: number;
  unit: ItemUnit | null;
  unitPrice: number | null;
  total: number;
}

export interface ParsedReceipt {
  merchant: string | null;
  /** Lines from the top of the receipt, for brand / card matching by the caller. */
  headerLines: string[];
  taxId: string | null;
  /** Local time in ms. */
  purchasedAt: number | null;
  total: number | null;
  items: ParsedItem[];
  fiscalId: string | null;
  /** The receipt's number in the shop's till ("Çek No: 46690"). */
  receiptNo: string | null;
  /** "Endirimli məhsullardan qazancınız: 2.50": money saved on discounted items (already in the prices). */
  savings: number | null;
  /** True when the items add up to the total: a good sign, but still not a confirmation. */
  consistent: boolean;
}

// ── Text helpers ─────────────────────────────────────────────────────────────────────────────

/** Lower-case, Azerbaijani/Turkish letters folded to ASCII, accents dropped. Cyrillic is kept. */
export const fold = (value: string): string =>
  value
    .toLocaleLowerCase('en')
    .replace(/[əƏ]/g, 'e')
    .replace(/[ıİI]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[öÖ]/g, 'o')
    .replace(/[đĐ]/g, 'e') // OCR often reads Ə as Đ
    .replace(/[üÜ]/g, 'u')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** True when one of the words starts a word in the text ("tel" matches "Tel:", not "Pastel"). */
const has = (folded: string, words: readonly string[]) =>
  words.some((w) => {
    const at = folded.indexOf(w);
    if (at === -1) return false;
    for (let i = at; i !== -1; i = folded.indexOf(w, i + 1)) {
      if (i === 0 || !/\p{L}/u.test(folded[i - 1]!)) return true;
    }
    return false;
  });

const TOTAL_WORDS = ['cemi', 'yekun', 'odenilmeli', 'umumi', 'итого', 'всего', 'к оплате', 'сумма', 'toplam', 'total'];
const VAT_WORDS = ['edv', 'odv', 'bdv', 'ddv', 'ндс', 'vat', 'kdv', 'vergi', 'налог'];
const PAYMENT_WORDS = [
  'nagd',
  'налич',
  'kart ile',
  'kartla',
  'bank kart',
  'безнал',
  'оплата карт',
  'qaliq',
  'сдача',
  'qaytar',
  'cash',
  'change',
];
const DISCOUNT_WORDS = ['endirim', 'скидк', 'indirim', 'discount'];
const SAVINGS_WORDS = ['qazanc', 'qenaet', 'экономи', 'сэконом', 'kazanc', 'you saved', 'savings'];
/** Lines that name the shop itself: "TS adı: TAM STORE - NƏRİMANOV FİLİALI", "Obyektin adı: …". */
const SHOP_NAME_RE = /^(?:ts|vo|obyektin|magaza|satis noqtesinin|ticaret obyektinin)\s*ad[i1l]\s*:\s*(.+)$/;
/** Words for "unit" printed in the quantity column, never part of a product name. */
const UNIT_WORDS_RE =
  /(?<![\p{L}\p{N}])(?:adet|ədəd|eded|ed|шт|pcs|kq|kg|кг|paket|pak|упак|qutu|metr|метр|litr|литр)(?![\p{L}\p{N}])\.?/giu;
const HEADER_WORDS = [
  'voen',
  'инн',
  'kassa',
  'касс',
  'cek',
  'чек',
  'satici',
  'кассир',
  'tarix',
  'saat',
  'дата',
  'ünvan',
  'unvan',
  'адрес',
  'tel',
  'obyekt',
  'malin adi',
  'mehsulun adi',
  'наименование',
  'fiskal',
  'фиск',
  'n:',
  '№',
];
const COMPANY_RE =
  /(?<![\p{L}\p{N}])(mmc|asc|qsc|ascs|ооо|оао|зао|ип|llc|ltd|mms|fs|mehdud mesuliyyetli|ortaq cemiyyet|sehmdar cemiyyet)(?![\p{L}\p{N}])/iu;

const DATE_RE = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2}))?/;
const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})(?:[ T]+(\d{1,2}):(\d{2}))?/;
const TIME_RE = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
const AMOUNT_RE = /-?\d{1,6}(?:[  ]\d{3})*[.,]\d{2}(?!\d)/g;
const QTY_RE = /(\d+(?:[.,]\d{1,3})?)\s*(?:ed|ədəd|eded|шт|pcs|kq|kg|кг|l|lt|л)?\.?\s*[x×х*]\s*(\d{1,6}[.,]\d{2})/i;

const toNumber = (s: string): number => Number(s.replace(/[  ]/g, '').replace(',', '.'));

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Removes dates and times so their digits aren't taken for prices. */
const stripDates = (s: string) => s.replace(ISO_DATE_RE, ' ').replace(DATE_RE, ' ').replace(TIME_RE, ' ');

const amountsIn = (s: string): number[] => (stripDates(s).match(AMOUNT_RE) ?? []).map(toNumber);

const letterCount = (s: string) => (s.match(/\p{L}/gu) ?? []).length;

// ── Receipt area ─────────────────────────────────────────────────────────────────────────────

/**
 * Keeps the text that belongs to the receipt and drops what was photographed around it (a
 * screen, a keyboard, another paper). Lines are joined into columns wherever their horizontal
 * spans overlap; the receipt is the column holding the most text.
 */
const centerX = (l: OcrLine) => ((l.left ?? 0) + (l.right ?? 1)) / 2;

export const receiptArea = (lines: readonly OcrLine[]): OcrLine[] => {
  if (lines.length < 4 || lines.some((l) => l.left === undefined || l.right === undefined)) return [...lines];
  // How many lines cover each slice of the photo's width. The receipt is the dense band;
  // a screen, keyboard or a second receipt beside it only adds a thin layer.
  const BINS = 100;
  const coverage = new Array<number>(BINS).fill(0);
  for (const l of lines) {
    if (letterCount(l.text) + (l.text.match(/\d/g) ?? []).length < 2) continue;
    const from = Math.max(0, Math.floor(l.left! * BINS));
    const to = Math.min(BINS - 1, Math.ceil(l.right! * BINS) - 1);
    for (let b = from; b <= to; b++) coverage[b]! += 1;
  }
  const peak = Math.max(...coverage);
  const peakAt = coverage.indexOf(peak);
  const floor = peak * 0.3;
  let from = peakAt;
  let to = peakAt;
  while (from > 0 && coverage[from - 1]! >= floor) from--;
  while (to < BINS - 1 && coverage[to + 1]! >= floor) to++;
  const lo = from / BINS - 0.02;
  const hi = (to + 1) / BINS + 0.02;
  const main = lines.filter((l) => {
    const c = centerX(l);
    return c >= lo && c <= hi;
  });
  if (main.length === 0) return [...lines];
  const top = Math.min(...main.map((l) => l.top));
  const bottom = Math.max(...main.map((l) => l.top + l.height));
  // A price column printed apart from the names sits outside the band: keep amounts beside it.
  return lines.filter((l) => {
    if (main.includes(l)) return true;
    const isAmount = /\d[.,]\d{2}$/.test(l.text.trim()) && letterCount(l.text) <= 3; // "2 шт x 95,00"
    return isAmount && l.top >= top - 0.02 && l.top + l.height <= bottom + 0.02;
  });
};

const AMOUNT_ONLY_RE = /^[-−]?\d{1,6}[.,]\d{2}$/;

/**
 * How much a printed row climbs or falls across the photo (Δy per unit of x), for a receipt
 * photographed at an angle. Chosen so that prices line up with the labels to their left.
 */
export const estimateSkew = (lines: readonly OcrLine[]): number => {
  if (lines.some((l) => l.left === undefined || l.right === undefined)) return 0;
  // The OCR measured each line's tilt: take the median of the longer lines.
  const measured = lines
    .filter((l) => l.slope !== undefined && l.right! - l.left! > 0.15)
    .map((l) => l.slope!)
    .sort((a, b) => a - b);
  if (measured.length >= 3) return measured[Math.floor(measured.length / 2)]!;
  const amounts = lines.filter((l) => AMOUNT_ONLY_RE.test(l.text.trim()));
  const labels = lines.filter((l) => letterCount(l.text) >= 3);
  if (amounts.length < 3 || labels.length < 3) return 0;
  let best = { skew: 0, cost: Infinity };
  let level = Infinity;
  for (let k = -40; k <= 40; k++) {
    const skew = k * 0.0025;
    const center = (l: OcrLine) => l.top + l.height / 2 - skew * (centerX(l) - 0.5);
    let cost = 0;
    for (const a of amounts) {
      const ca = center(a);
      let nearest = 1;
      for (const b of labels) {
        if (b.left! >= a.left!) continue;
        nearest = Math.min(nearest, Math.abs(center(b) - ca) / a.height);
      }
      cost += Math.min(nearest, 1);
    }
    cost /= amounts.length;
    if (skew === 0) level = cost;
    if (cost < best.cost - 1e-9) best = { skew, cost };
  }
  // Rows are evenly spaced, so a wrong tilt can line prices up with the row below just as
  // well. Only correct when it is clearly better than taking the photo as level.
  return best.cost < level * 0.5 ? best.skew : 0;
};

// ── Rows ─────────────────────────────────────────────────────────────────────────────────────

/** Joins OCR observations that sit on the same printed row (receipts are two-column: name … price). */
export const groupRows = (lines: readonly OcrLine[]): string[] => {
  const skew = estimateSkew(lines);
  const level = (l: OcrLine) => l.top + l.height / 2 - (l.left === undefined ? 0 : skew * (centerX(l) - 0.5));
  const sorted = [...lines].filter((l) => l.text.trim().length > 0).sort((a, b) => level(a) - level(b));
  const rows: { center: number; height: number; parts: OcrLine[] }[] = [];
  for (const line of sorted) {
    const center = level(line);
    const row = rows[rows.length - 1];
    if (row && Math.abs(center - row.center) < Math.min(row.height, line.height) * 0.6) {
      row.parts.push(line);
    } else {
      rows.push({ center, height: line.height, parts: [line] });
    }
  }
  return rows.map((r) =>
    r.parts
      .sort((a, b) => (a.left ?? 0) - (b.left ?? 0))
      .map((p) => p.text.trim())
      .join(' ')
      .replace(/\s+/g, ' '),
  );
};

// ── Fields ───────────────────────────────────────────────────────────────────────────────────

const parseDate = (rows: readonly string[]): number | null => {
  for (const row of rows) {
    const iso = ISO_DATE_RE.exec(row);
    const m = iso ?? DATE_RE.exec(row);
    if (!m) continue;
    let [d, mo, y] = iso ? [+m[3]!, +m[2]!, +m[1]!] : [+m[1]!, +m[2]!, +m[3]!];
    if (y < 100) y += 2000;
    // The time may be printed apart from the date ("Tarix: 12.03.2025 Saat: 18:42"), on the
    // same row or one of the next two.
    const after = [
      row.slice((m.index ?? 0) + m[0].length),
      ...rows.slice(rows.indexOf(row) + 1, rows.indexOf(row) + 3),
    ];
    const loose = m[4]
      ? null
      : (after.map((r) => /(?:^|\D)(\d{1,2}):(\d{2})(?!\d)/.exec(r)).find((x) => x !== null) ?? null);
    const hh = m[4] ? +m[4] : loose ? +loose[1]! : 12;
    const mm = m[5] ? +m[5] : loose ? +loose[2]! : 0;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2015 || y > 2100 || hh > 23 || mm > 59) continue;
    const date = new Date(y, mo - 1, d, hh, mm);
    if (date.getMonth() !== mo - 1) continue;
    return date.getTime();
  }
  return null;
};

const parseTaxId = (rows: readonly string[]): string | null => {
  for (const row of rows) {
    const m = /(?:voen|инн|vergi)\D{0,6}(\d{10,12})/.exec(fold(row));
    if (m) return m[1]!;
  }
  return null;
};

/** The e-kassa QR carries the receipt's fiscal id (as `doc=` or the last path part). */
export const parseFiscalId = (codes: readonly string[]): string | null => {
  for (const code of codes) {
    if (!/e-?kassa/i.test(code)) continue;
    const param = /[?&#](?:doc|fiscalId|fiscal_id|id)=([A-Za-z0-9]{6,})/i.exec(code);
    if (param) return param[1]!;
    const tail = /\/([A-Za-z0-9]{8,})\/?$/.exec(code);
    if (tail) return tail[1]!;
  }
  return null;
};

/** "Çek No: 46690", "Çek nömrəsi №: 361223", "Чек № 123". */
const parseReceiptNo = (rows: readonly string[]): string | null => {
  for (const row of rows) {
    const m = /(?:cek|чек)\s*(?:no|nomr\p{L}*|№)?[\s:.#№º]*(?:n[oº]?|№)?[\s:.#№º]*(\d{3,12})(?!\d)/u.exec(fold(row));
    if (m) return m[1]!;
  }
  return null;
};

/** "Fiscal ID: 7kq6QysmP4r1", printed under the e-kassa QR. */
const parseFiscalIdText = (rows: readonly string[]): string | null => {
  for (const row of rows) {
    const m = /fis[ck]al\s*id\s*:?\s*([A-Za-z0-9]{8,})/i.exec(row);
    if (m) return m[1]!;
  }
  return null;
};

const cleanName = (s: string): string =>
  s
    .replace(/^\s*(?:#?\d{1,4}[.)]?\s+)/, '') // row numbers
    .replace(/\b\d{8,14}\b/g, ' ') // product barcodes
    .replace(/[|*=_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** '"Bazarstore" MMC' → 'Bazarstore'; 'ООО «Вкусно»' → 'Вкусно'. */
const merchantName = (s: string): string | null => {
  const name = cleanName(s)
    .replace(/(?<![\p{L}\p{N}])(mmc|asc|qsc|ascs|ооо|оао|зао|ип|llc|ltd|mmş|mms|fs)(?![\p{L}\p{N}])\.?/giu, ' ')
    .replace(/["“”«»'„]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (name.length < 2) return null;
  // "TAM STORE" → "Tam Store": receipts print names in capitals.
  const cased = /\p{Ll}/u.test(name)
    ? name
    : name
        .toLocaleLowerCase('tr')
        .replace(/(^|\s)(\p{L})/gu, (_, sp: string, ch: string) => sp + ch.toLocaleUpperCase('tr'));
  return cased.slice(0, 60);
};

/** The shop's own name from a "TS adı: … - … FİLİALI" line, without the branch. */
const shopNameFrom = (row: string): string | null => {
  if (!SHOP_NAME_RE.test(fold(row))) return null;
  const value = row
    .slice(row.indexOf(':') + 1)
    .split(/\s[-–—]\s|\(/)[0]!
    .replace(/(?<![\p{L}\p{N}])(?:filiali|filial|branch|филиал)(?![\p{L}\p{N}])/giu, ' ')
    .replace(/(?<![\p{L}\p{N}])m[əe]hdud\s+m[əe]suliyy[əe]tli\s+c[əe]miyy[əe]ti?(?![\p{L}\p{N}])/giu, ' ');
  return value.trim() || null;
};

const unitOf = (folded: string): ParsedItem['unit'] => {
  if (/(?<![\p{L}\p{N}])\d*\s*(kq|kg|кг)(?![\p{L}\p{N}])/u.test(folded)) return 'kg';
  if (/(?<![\p{L}\p{N}])\d*\s*(ed|eded|adet|шт|pcs)(?![\p{L}\p{N}])/u.test(folded)) return 'pcs';
  if (/(?<![\p{L}\p{N}])(paket|pak|упак|уп|pack)(?![\p{L}\p{N}])/u.test(folded)) return 'pack';
  if (/(?<![\p{L}\p{N}])(qutu|кор|box)(?![\p{L}\p{N}])/u.test(folded)) return 'box';
  if (/(?<![\p{L}\p{N}])(metr|метр)(?![\p{L}\p{N}])/u.test(folded)) return 'm';
  if (/(?<![\p{L}\p{N}])(litr|литр)(?![\p{L}\p{N}])/u.test(folded)) return 'l';
  return null;
};

// ── Receipt ──────────────────────────────────────────────────────────────────────────────────

export const parseReceipt = (lines: readonly OcrLine[], codes: readonly string[] = []): ParsedReceipt => {
  const rows = groupRows(receiptArea(lines.filter((l) => l.confidence >= 0.2)));
  const folded = rows.map(fold);

  // Total: a total-word row with an amount (not VAT). The largest such amount wins
  // ("Cəmi 12.40" vs a smaller "Endirim cəmi 0.60").
  let totalIndex = -1;
  let total: number | null = null;
  for (let i = 0; i < rows.length; i++) {
    const f = folded[i]!;
    if (!has(f, TOTAL_WORDS) || has(f, VAT_WORDS) || has(f, SAVINGS_WORDS)) continue;
    const amounts = amountsIn(rows[i]!);
    const next = amounts.length === 0 && i + 1 < rows.length ? amountsIn(rows[i + 1]!) : [];
    const value = amounts.at(-1) ?? (next.length === 1 ? next[0] : undefined);
    if (value === undefined || value <= 0) continue;
    if (totalIndex === -1) totalIndex = i;
    if (total === null || value > total) total = value;
  }

  // Header: everything above the first priced row.
  const firstPriced = rows.findIndex((r, i) => amountsIn(r).length > 0 && !has(folded[i]!, HEADER_WORDS));
  const headerEnd = firstPriced === -1 ? Math.min(rows.length, 6) : firstPriced;
  const headerLines = rows.slice(0, headerEnd).filter((r) => letterCount(r) >= 3);
  const shop = rows.map(shopNameFrom).find((n) => n !== null);
  const company = headerLines.find((r) => COMPANY_RE.test(fold(r)));
  const merchant =
    shop ?? company ?? headerLines.find((r, i) => !has(fold(r), HEADER_WORDS) && i < 4 && !/\d{5,}/.test(r)) ?? null;

  // Items: priced rows between the header and the total.
  const end = totalIndex === -1 ? rows.length : totalIndex;
  const items: ParsedItem[] = [];
  let pendingName: string | null = null;
  for (let i = Math.max(0, headerEnd - 1); i < end; i++) {
    const row = rows[i]!;
    const f = folded[i]!;
    if (
      has(f, VAT_WORDS) ||
      has(f, PAYMENT_WORDS) ||
      has(f, HEADER_WORDS) ||
      has(f, TOTAL_WORDS) ||
      has(f, SAVINGS_WORDS)
    ) {
      pendingName = null;
      continue;
    }
    const amounts = amountsIn(row);
    if (amounts.length === 0) {
      // A name printed on its own row, with the numbers on the next row. Rows with no words
      // (a barcode, stray marks) sit between the two and keep the name waiting.
      const own = cleanName(stripDates(row));
      if (letterCount(own) >= 3) pendingName = own;
      continue;
    }
    const qty = QTY_RE.exec(stripDates(row));
    const namePart = cleanName(
      stripDates(row)
        .replace(QTY_RE, ' ')
        .replace(AMOUNT_RE, ' ')
        .replace(/(?<![\p{L}\p{N}])\d+(?:[.,]\d{1,3})?\s*(?:ed|ədəd|eded|adet|шт|kq|kg|кг)(?![\p{L}\p{N}])\.?/giu, ' ')
        .replace(new RegExp(`${UNIT_WORDS_RE.source}\\s+\\d+(?:[.,]\\d{1,3})?(?![\\p{L}\\p{N}])`, 'giu'), ' ') // "ADET 1"
        .replace(UNIT_WORDS_RE, ' '),
    );
    const ownName = letterCount(namePart) >= 3;
    const name = ownName ? namePart : pendingName;
    const raw = ownName || !pendingName ? row : `${pendingName} / ${row}`;
    pendingName = null;
    if (!name) continue;

    let lineTotal = amounts.at(-1)!;
    let quantity = 1;
    let unitPrice: number | null = null;
    if (qty) {
      quantity = toNumber(qty[1]!);
      unitPrice = toNumber(qty[2]!);
      if (amounts.length === 1 && Math.abs(amounts[0]! - unitPrice) < 0.001 && quantity !== 1) {
        lineTotal = round2(quantity * unitPrice); // only the unit price was printed
      }
    } else if (amounts.length >= 2) {
      unitPrice = amounts.at(-2)!;
      if (unitPrice > 0) {
        const q = lineTotal / unitPrice;
        if (Math.abs(q - Math.round(q * 1000) / 1000) < 0.001 && q > 0) quantity = Math.round(q * 1000) / 1000;
      }
    }
    if (has(f, DISCOUNT_WORDS)) {
      // "ENDİRİM % 0.00 … 10.49": the discount is the small figure; the rest are other columns.
      const discount = Math.min(...amounts.map(Math.abs));
      const soFar = items.reduce((acc, it) => acc + it.total, 0);
      if (discount === 0 || discount >= soFar) continue;
      lineTotal = -discount;
      quantity = 1;
      unitPrice = null;
    }
    if (!Number.isFinite(lineTotal) || lineTotal === 0) continue;
    items.push({
      rawText: raw,
      name: name.slice(0, 80),
      quantity: quantity || 1,
      unit: unitOf(f) ?? (quantity % 1 !== 0 ? 'kg' : null),
      unitPrice,
      total: round2(lineTotal),
    });
  }

  let savings: number | null = null;
  for (let i = 0; i < rows.length; i++) {
    if (!has(folded[i]!, SAVINGS_WORDS)) continue;
    const value = amountsIn(rows[i]!).at(-1);
    if (value !== undefined && value > 0) savings = value;
  }

  const sum = round2(items.reduce((acc, it) => acc + it.total, 0));
  const consistent = total !== null && items.length > 0 && Math.abs(sum - total) <= 0.011;

  return {
    merchant: merchant ? merchantName(merchant) : null,
    headerLines,
    taxId: parseTaxId(rows),
    purchasedAt: parseDate(rows),
    total: total ?? (items.length > 0 ? sum : null),
    items,
    fiscalId: parseFiscalId(codes) ?? parseFiscalIdText(rows),
    receiptNo: parseReceiptNo(rows),
    savings,
    consistent,
  };
};

// ── Products ─────────────────────────────────────────────────────────────────────────────────

const fmt = (n: number) => String(Math.round(n * 1000) / 1000);

/**
 * A key that groups the same product across receipts and stores: folded, sizes normalised
 * ("1000 ml" = "1 L" = "1l"), store codes and percentages dropped. The user can merge keys.
 */
export const productKey = (name: string): string => {
  let s = fold(name)
    .replace(/(\d+(?:[.,]\d+)?)\s*(ml|мл)(?![\p{L}\p{N}])/gu, (_, n: string) => ` ${fmt(toNumber(n) / 1000)}l `)
    .replace(/(\d+(?:[.,]\d+)?)\s*(l|lt|litr|л)(?![\p{L}\p{N}])/gu, (_, n: string) => ` ${fmt(toNumber(n))}l `)
    .replace(/(\d+(?:[.,]\d+)?)\s*(g|gr|q|qr|г)(?![\p{L}\p{N}])/gu, (_, n: string) => ` ${fmt(toNumber(n) / 1000)}kg `)
    .replace(/(\d+(?:[.,]\d+)?)\s*(kg|kq|кг)(?![\p{L}\p{N}])/gu, (_, n: string) => ` ${fmt(toNumber(n))}kg `)
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/\b\d{4,}\b/g, ' ')
    .replace(/[^\p{L}\p{N}. ]+/gu, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
};

// ── Duplicates ───────────────────────────────────────────────────────────────────────────────

/** What identifies one printed receipt, whichever way it was scanned. */
export interface ReceiptIdentity {
  fiscalId: string | null;
  taxId: string | null;
  receiptNo: string | null;
  purchasedAt: number | null;
  total: number | null;
}

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
const sameMinute = (a: number, b: number) => Math.floor(a / 60_000) === Math.floor(b / 60_000);

/**
 * True when two readings are the same printed receipt. The fiscal id alone isn't enough: OCR
 * reads it differently from one photo to the next, so the shop's tax id, the receipt number,
 * the time and the total are compared too.
 */
export const sameReceipt = (a: ReceiptIdentity, b: ReceiptIdentity): boolean => {
  if (a.fiscalId && b.fiscalId && a.fiscalId.toLowerCase() === b.fiscalId.toLowerCase()) return true;
  const shop = a.taxId !== null && a.taxId === b.taxId;
  const when = a.purchasedAt !== null && b.purchasedAt !== null;
  if (a.receiptNo && a.receiptNo === b.receiptNo && when && sameDay(a.purchasedAt!, b.purchasedAt!)) {
    return shop || (a.total !== null && a.total === b.total);
  }
  return shop && when && sameMinute(a.purchasedAt!, b.purchasedAt!) && a.total !== null && a.total === b.total;
};
