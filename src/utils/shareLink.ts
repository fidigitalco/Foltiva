/**
 * Links for sharing a card with someone who also uses Foltiva. Pure, so it runs in plain Node tests.
 *
 * The link opens a small public web page (SHARE_PAGE_URL). The card (name, code, format, category,
 * color) is in the URL fragment, so it never reaches the web server. The page shows the number and an
 * "Add to Foltiva" button that opens the app's new-card form, filled in, through the foltiva:// scheme.
 */

export interface SharedCard {
  name: string;
  code: string;
  /** Barcode symbology id, or null for a number-only card. */
  format: string | null;
  /** Built-in category key ("supermarket"…); custom categories are not shared. */
  categoryKey: string | null;
  color: string | null;
}

/** Bumped if the fragment format ever changes, so the page and app can read older links. */
const VERSION = '1';

export const buildShareLink = (pageUrl: string, card: SharedCard): string => {
  const params = new URLSearchParams({ v: VERSION, n: card.name.slice(0, 60), c: card.code.slice(0, 512) });
  if (card.format) params.set('f', card.format);
  if (card.categoryKey && /^[a-z]+$/.test(card.categoryKey)) params.set('k', card.categoryKey);
  if (card.color && /^#[0-9A-F]{6}$/i.test(card.color)) params.set('col', card.color.slice(1).toUpperCase());
  return `${pageUrl}#${params.toString()}`;
};

/**
 * Reads a share link (or just its fragment) back into the app's new-card form params.
 * Returns null when the link holds no card. Values are re-checked by the form before saving.
 */
export const parseShareFragment = (linkOrFragment: string): Record<string, string> | null => {
  const hash = linkOrFragment.includes('#') ? linkOrFragment.slice(linkOrFragment.indexOf('#') + 1) : linkOrFragment;
  const params = new URLSearchParams(hash);
  const name = params.get('n')?.trim();
  const code = params.get('c')?.trim();
  if (!name || !code) return null;
  const format = params.get('f');
  const key = params.get('k');
  const color = params.get('col');
  return {
    mode: 'shared',
    name: name.slice(0, 60),
    code: code.slice(0, 512),
    ...(format && /^[a-z0-9_]+$/.test(format) ? { format } : { numberOnly: '1' }),
    ...(key && /^[a-z]+$/.test(key) ? { categoryId: `cat_${key}` } : {}),
    ...(color && /^[0-9A-F]{6}$/i.test(color) ? { color: `#${color.toUpperCase()}` } : {}),
  };
};

/**
 * The new-card form params when a scanned code is a Foltiva share link (a friend showing their card's
 * share QR), whether it is the web link or the foltiva:// link. Null for any other code.
 */
export const shareParamsFromScan = (
  value: string,
  pageUrl: string | readonly string[],
): Record<string, string> | null => {
  const v = value.trim();
  const pages = typeof pageUrl === 'string' ? [pageUrl] : pageUrl;
  if (pages.some((page) => v.startsWith(page)) && v.includes('#')) return parseShareFragment(v);
  const app = /^foltiva:\/\/add\/shared\?(.*)$/i.exec(v);
  return app ? parseShareFragment(app[1] ?? '') : null;
};
