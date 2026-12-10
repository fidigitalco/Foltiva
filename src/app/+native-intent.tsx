import { parseShareFragment } from '@/utils/shareLink';

/**
 * Routes files opened with Foltiva ("Share → Foltiva" on a .pkpass) to the Wallet-pass import, and a
 * card shared by another Foltiva user (foltiva://add/shared?n=…&c=…, from the share web page) to the
 * new-card form, filled in. Every other link passes through unchanged.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (/\.pkpass$/i.test(path.split('?')[0] ?? '') && /^file:/i.test(path)) {
      return `/add/pass?uri=${encodeURIComponent(path)}`;
    }
    const shared = /(?:^|\/)add\/shared\?(.*)$/.exec(path);
    if (shared) {
      const params = parseShareFragment(shared[1] ?? '');
      return params ? `/add/form?${new URLSearchParams(params).toString()}` : '/';
    }
  } catch {
    // Fall through to the default handling.
  }
  return path;
}
