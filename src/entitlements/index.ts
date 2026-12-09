import { Platform } from 'react-native';

import { localProvider } from './providers/localProvider';
import { storeProvider } from './providers/storeProvider';
import type { EntitlementProvider } from './types';

export { TEST_PURCHASES } from './providers/localProvider';

export * from './plans';
export * from './types';

/**
 * The single place that decides which billing backend is active.
 * To integrate store billing, implement `EntitlementProvider` (see docs/MONETIZATION.md)
 * and return it here — no screen or store needs to change.
 */
export const entitlementProvider: EntitlementProvider = Platform.OS === 'ios' ? storeProvider : localProvider;
