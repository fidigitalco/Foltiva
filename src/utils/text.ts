/** Accent- and case-insensitive normalisation, with Azerbaijani/Turkish letters folded to ASCII. */
export const normalizeForSearch = (value: string): string =>
  value
    .toLocaleLowerCase('en')
    .replace(/[əƏ]/g, 'e')
    .replace(/[ıİI]/g, 'i')
    .replace(/[şŞ]/g, 's')
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[öÖ]/g, 'o')
    .replace(/[üÜ]/g, 'u')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();

export const initials = (name: string): string => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[1]![0]}`.toUpperCase();
};

/** Groups long numeric codes in blocks of 4 for readability (display only, never stored). */
export const formatCodeForDisplay = (value: string): string => {
  if (/^\d{9,}$/.test(value)) return value.replace(/(\d{4})(?=\d)/g, '$1 ');
  return value;
};
