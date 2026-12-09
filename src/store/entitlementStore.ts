import { create } from 'zustand';

import {
  entitlementProvider,
  NO_ENTITLEMENT,
  PRO_LIFETIME_PRODUCT_ID,
  TEST_PURCHASES,
  type EntitlementSnapshot,
  type ProProduct,
  type PurchaseResult,
} from '@/entitlements';

interface EntitlementState extends EntitlementSnapshot {
  ready: boolean;
  purchasesAvailable: boolean;
  /** The lifetime Pro product with its localized price, once loaded from the provider. */
  product: ProProduct | null;
  init: () => Promise<void>;
  purchaseLifetime: () => Promise<PurchaseResult>;
  restore: () => Promise<EntitlementSnapshot>;
  /** Development builds only. */
  setDeveloperPro: (isPro: boolean) => Promise<void>;
  reset: () => Promise<void>;
}

/**
 * App-wide view of the user's plan. Screens read `isPro` from here; only the provider
 * knows how Pro is obtained. Losing Pro never removes or locks existing cards.
 */
export const useEntitlementStore = create<EntitlementState>((set) => ({
  ...NO_ENTITLEMENT,
  ready: false,
  purchasesAvailable: entitlementProvider.purchasesAvailable,
  product: null,

  init: async () => {
    const [snapshot, products] = await Promise.all([
      entitlementProvider.getSnapshot().catch(() => NO_ENTITLEMENT),
      entitlementProvider.getProducts().catch((): ProProduct[] => []),
    ]);
    const product = products.find((p) => p.id === PRO_LIFETIME_PRODUCT_ID) ?? null;
    set({ ...snapshot, product, ready: true });
  },

  purchaseLifetime: async () => {
    const result = await entitlementProvider.purchase(PRO_LIFETIME_PRODUCT_ID).catch((e: unknown): PurchaseResult => ({
      status: 'error',
      message: e instanceof Error ? e.message : String(e),
    }));
    if (result.status === 'purchased') set({ ...result.snapshot });
    return result;
  },

  restore: async () => {
    const snapshot = await entitlementProvider.restore().catch(() => NO_ENTITLEMENT);
    set({ ...snapshot });
    return snapshot;
  },

  setDeveloperPro: async (isPro) => {
    if (!TEST_PURCHASES || !entitlementProvider.setDeveloperOverride) return;
    const snapshot = await entitlementProvider.setDeveloperOverride(isPro);
    set({ ...snapshot });
  },

  reset: async () => {
    await entitlementProvider.clearCache().catch(() => undefined);
    set({ ...NO_ENTITLEMENT });
  },
}));
