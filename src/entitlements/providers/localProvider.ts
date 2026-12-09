import { settingsRepository } from '@/database/settingsRepository';
import { NO_ENTITLEMENT, type EntitlementProvider, type EntitlementSnapshot } from '../types';

/**
 * Offline provider used until store billing is integrated.
 *
 * - Sells nothing (`purchasesAvailable: false`) and makes no network requests.
 * - In development builds (`__DEV__`) Pro can be simulated to test gated UI.
 *   Release builds ignore the override, so it can never unlock Pro for real users.
 */
export const localProvider: EntitlementProvider = {
  id: 'local',
  purchasesAvailable: false,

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
    return [];
  },

  async purchase() {
    return { status: 'unavailable' };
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
