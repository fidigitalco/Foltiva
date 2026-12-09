import { localProvider } from './providers/localProvider';
import type { EntitlementProvider } from './types';

export * from './plans';
export * from './types';

/**
 * The single place that decides which billing backend is active.
 * To integrate store billing, implement `EntitlementProvider` (see docs/MONETIZATION.md)
 * and return it here — no screen or store needs to change.
 */
export const entitlementProvider: EntitlementProvider = localProvider;
