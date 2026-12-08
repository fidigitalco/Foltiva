/** GS1 mod-10 check digit for EAN/UPC/ITF-14 bodies (digits without the check digit). */
export const gs1CheckDigit = (body: string): number => {
  let sum = 0;
  const digits = body.split('').reverse();
  digits.forEach((d, i) => {
    const n = Number(d);
    sum += i % 2 === 0 ? n * 3 : n;
  });
  return (10 - (sum % 10)) % 10;
};

export const withGs1CheckDigit = (body: string): string => `${body}${gs1CheckDigit(body)}`;

export const hasValidGs1CheckDigit = (full: string): boolean => {
  if (!/^\d+$/.test(full) || full.length < 2) return false;
  return gs1CheckDigit(full.slice(0, -1)) === Number(full.slice(-1));
};

/** Expands a UPC-E (8 digits: number system + 6 + check) to its UPC-A body (11 digits, no check). */
export const upcEToUpcABody = (upce: string): string | null => {
  if (!/^[01]\d{6,7}$/.test(upce)) return null;
  const ns = upce[0]!;
  const d = upce.slice(1, 7);
  const last = d[5]!;
  let manufacturer: string;
  let product: string;
  switch (last) {
    case '0':
    case '1':
    case '2':
      manufacturer = `${d[0]}${d[1]}${last}00`;
      product = `00${d[2]}${d[3]}${d[4]}`;
      break;
    case '3':
      manufacturer = `${d[0]}${d[1]}${d[2]}00`;
      product = `000${d[3]}${d[4]}`;
      break;
    case '4':
      manufacturer = `${d[0]}${d[1]}${d[2]}${d[3]}0`;
      product = `0000${d[4]}`;
      break;
    default:
      manufacturer = `${d[0]}${d[1]}${d[2]}${d[3]}${d[4]}`;
      product = `0000${last}`;
  }
  return `${ns}${manufacturer}${product}`;
};
