import { settingsRepository } from '@/database/settingsRepository';
import { PRO_LIFETIME_PRODUCT_ID } from '../plans';
import { NO_ENTITLEMENT, type EntitlementProvider, type EntitlementSnapshot, type ProProduct } from '../types';

/** Placeholder shown in development until real store prices are loaded. Change freely. */
const TEST_PRODUCT: ProProduct = { id: PRO_LIFETIME_PRODUCT_ID, displayPrice: '$4.99', title: 'Lifetime Pro' };

/**
 * Test purchases are on in development builds and in builds made with EXPO_PUBLIC_TEST_PURCHASES=1
 * (local device builds, the EAS "preview" profile). App Store builds (EAS "production") leave the
 * variable unset, so they can never unlock Pro without paying.
 */
export const TEST_PURCHASES = __DEV__ || process.env.EXPO_PUBLIC_TEST_PURCHASES === '1';

/**
 * Offline provider used until store billing is integrated.
 *
 * - Makes no network requests. Store builds sell nothing (`purchasesAvailable: false`).
 * - In test builds (`TEST_PURCHASES`) "Buy" runs a simulated purchase and Pro can be
 *   toggled, so the paywall flow can be tested in Expo Go and on a device.
 *   Store builds ignore the override, so it can never unlock Pro for real users.
 */
export const localProvider: EntitlementProvider = {
  id: 'local',
  purchasesAvailable: TEST_PURCHASES,

  async getSnapshot(): Promise<EntitlementSnapshot> {
    if (!TEST_PURCHASES) return NO_ENTITLEMENT;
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
    return TEST_PURCHASES ? [TEST_PRODUCT] : [];
  },

  async purchase(productId) {
    if (!TEST_PURCHASES) return { status: 'unavailable' };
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
    if (!TEST_PURCHASES) return NO_ENTITLEMENT;
    await settingsRepository.set('devPro', String(isPro));
    return this.getSnapshot();
  },

  async clearCache() {
    await settingsRepository.remove('devPro');
  },
};
