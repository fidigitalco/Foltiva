import { settingsRepository } from '@/database/settingsRepository';
import { PRO_LIFETIME_PRODUCT_ID } from '../plans';
import { NO_ENTITLEMENT, type EntitlementProvider, type EntitlementSnapshot, type ProProduct } from '../types';

/** Placeholder shown in development until real store prices are loaded. Change freely. */
const TEST_PRODUCT: ProProduct = { id: PRO_LIFETIME_PRODUCT_ID, displayPrice: '$4.99', title: 'Lifetime Pro' };

/**
 * Offline provider used until store billing is integrated.
 *
 * - Makes no network requests. Release builds sell nothing (`purchasesAvailable: false`).
 * - In development builds (`__DEV__`) "Buy" runs a simulated purchase and Pro can be
 *   toggled, so the paywall flow can be tested in Expo Go.
 *   Release builds ignore the override, so it can never unlock Pro for real users.
 */
export const localProvider: EntitlementProvider = {
  id: 'local',
  purchasesAvailable: __DEV__,

  async getSnapshot(): Promise<EntitlementSnapshot> {
    if (!__DEV__) return NO_ENTITLEMENT;
    try {
      const all = await settingsRepository.getAll();
      return all.devPro === 'true'
        ? { isPro: true, source: 'developer', productId: null, verifiedAt: Date.now() }
        : NO_ENTITLEMENT;
    } catch {
      return NO_ENTITLEMENT;
    }
  },

  async getProducts() {
    return __DEV__ ? [TEST_PRODUCT] : [];
  },

  async purchase(productId) {
    if (!__DEV__) return { status: 'unavailable' };
    // Simulated store round-trip so the loading state is visible while testing.
    await new Promise((resolve) => setTimeout(resolve, 800));
    await settingsRepository.set('devPro', 'true');
    const snapshot = await this.getSnapshot();
    return { status: 'purchased', snapshot: { ...snapshot, productId } };
  },

  async restore() {
    return this.getSnapshot();
  },

  async setDeveloperOverride(isPro) {
    if (!__DEV__) return NO_ENTITLEMENT;
    await settingsRepository.set('devPro', String(isPro));
    return this.getSnapshot();
  },

  async clearCache() {
    await settingsRepository.remove('devPro');
  },
};
