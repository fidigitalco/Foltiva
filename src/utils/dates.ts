/** Date helpers for receipts. Pure. */

const pad = (n: number) => String(n).padStart(2, '0');

export const formatDateTime = (ms: number, locale: string): string => {
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(ms);
  } catch {
    return toDateTimeInput(ms);
  }
};

export const formatDay = (ms: number, locale: string): string => {
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(
      ms,
    );
  } catch {
    return toDateTimeInput(ms).slice(0, 10);
  }
};

export const formatMonth = (year: number, month: number, locale: string): string => {
  try {
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
  } catch {
    return `${pad(month + 1)}.${year}`;
  }
};

/** "12.03.2025 18:42": the editable form of a date. */
export const toDateTimeInput = (ms: number): string => {
  const d = new Date(ms);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Accepts "12.03.2025", "12.03.2025 18:42", "12/03/25 18:42". Null when not a real date. */
export const parseDateTimeInput = (text: string): number | null => {
  const m = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?\s*$/.exec(text);
  if (!m) return null;
  const d = +m[1]!;
  const mo = +m[2]!;
  let y = +m[3]!;
  if (y < 100) y += 2000;
  const hh = m[4] ? +m[4] : 12;
  const mm = m[5] ? +m[5] : 0;
  const date = new Date(y, mo - 1, d, hh, mm);
  if (date.getMonth() !== mo - 1 || date.getDate() !== d || hh > 23 || mm > 59) return null;
  return date.getTime();
};

/** Start of the local day, for grouping. */
export const dayKey = (ms: number): number => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
