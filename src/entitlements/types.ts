/**
 * Billing-agnostic entitlement contract.
 *
 * The app only ever talks to an `EntitlementProvider`. Today that is the offline
 * `localProvider` (no purchases). Later it can be swapped for a RevenueCat, StoreKit 2 or
 * Google Play Billing implementation without touching screens or stores.
 */

export type EntitlementSource =
  /** No entitlement. */
  | 'none'
  /** Verified by the App Store / Google Play (future providers). */
  | 'store'
  /** Simulated in development builds only, for testing paywalled UI. */
  | 'developer';

export interface EntitlementSnapshot {
  isPro: boolean;
  source: EntitlementSource;
  /** Store product that granted Pro, if any. */
  productId: string | null;
  /** When the entitlement was last confirmed (epoch ms). Cached so Pro keeps working offline. */
  verifiedAt: number | null;
}

export interface ProProduct {
  id: string;
  /** Localized price string from the store, e.g. "€4.99". */
  displayPrice: string;
  title: string;
}

export type PurchaseResult =
  | { status: 'purchased'; snapshot: EntitlementSnapshot }
  | { status: 'cancelled' }
  | { status: 'pending' }
  /** Purchases are not offered in this build (current state). */
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export interface EntitlementProvider {
  readonly id: string;
  /** Whether this provider can actually sell Pro. The UI hides "Buy" when false. */
  readonly purchasesAvailable: boolean;
  /** Current entitlement. Must resolve offline (from a local cache) and never throw. */
  getSnapshot(): Promise<EntitlementSnapshot>;
  getProducts(): Promise<ProProduct[]>;
  purchase(productId: string): Promise<PurchaseResult>;
  restore(): Promise<EntitlementSnapshot>;
  /** Development builds only: toggle a simulated Pro entitlement. */
  setDeveloperOverride?(isPro: boolean): Promise<EntitlementSnapshot>;
  /** Forget any locally cached entitlement (used by "Erase all data"). */
  clearCache(): Promise<void>;
}

export const NO_ENTITLEMENT: EntitlementSnapshot = { isPro: false, source: 'none', productId: null, verifiedAt: null };
