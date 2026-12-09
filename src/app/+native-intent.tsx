/**
 * Routes files opened with Foltiva ("Share → Foltiva" on a .pkpass) to the Wallet-pass import.
 * Every other link passes through unchanged.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (/\.pkpass$/i.test(path.split('?')[0] ?? '') && /^file:/i.test(path)) {
      return `/add/pass?uri=${encodeURIComponent(path)}`;
    }
  } catch {
    // Fall through to the default handling.
  }
  return path;
}
