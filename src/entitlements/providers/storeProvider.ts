import {
  ErrorCode,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
  type Purchase,
} from 'expo-iap';

import { settingsRepository } from '@/database/settingsRepository';
import { PRO_LIFETIME_PRODUCT_ID } from '../plans';
import {
  NO_ENTITLEMENT,
  type EntitlementProvider,
  type EntitlementSnapshot,
  type ProProduct,
  type PurchaseResult,
} from '../types';
import { localProvider, TEST_PURCHASES } from './localProvider';

/** Products that unlock Pro. Add subscription ids here when they are created in App Store Connect. */
const PRO_PRODUCT_IDS = [PRO_LIFETIME_PRODUCT_ID];

let connecting: Promise<boolean> | null = null;
const connect = () => {
  connecting ??= initConnection()
    .then(() => true)
    .catch(() => {
      connecting = null;
      return false;
    });
  return connecting;
};

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

const readCache = async (): Promise<EntitlementSnapshot> => {
  try {
    const raw = (await settingsRepository.getAll()).storePro;
    return raw ? { ...NO_ENTITLEMENT, ...(JSON.parse(raw) as EntitlementSnapshot) } : NO_ENTITLEMENT;
  } catch {
    return NO_ENTITLEMENT;
  }
};

const writeCache = async (snapshot: EntitlementSnapshot) => {
  await settingsRepository.set('storePro', JSON.stringify(snapshot)).catch(() => undefined);
};

const snapshotFor = (purchase: Purchase | undefined): EntitlementSnapshot =>
  purchase
    ? { isPro: true, source: 'store', productId: purchase.productId, verifiedAt: Date.now() }
    : { ...NO_ENTITLEMENT, verifiedAt: Date.now() };

/** Asks the App Store what the user owns and caches the answer for offline use. */
const refresh = async (): Promise<EntitlementSnapshot> => {
  if (!(await connect())) throw new Error('store unavailable');
  const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
  const owned = purchases.find((p) => PRO_PRODUCT_IDS.includes(p.productId));
  const snapshot = snapshotFor(owned);
  await writeCache(snapshot);
  return snapshot;
};

/** In test builds the developer switch can still turn Pro on without the store. */
const withDeveloper = async (snapshot: EntitlementSnapshot): Promise<EntitlementSnapshot> => {
  if (snapshot.isPro || !TEST_PURCHASES) return snapshot;
  const dev = await localProvider.getSnapshot();
  return dev.isPro ? dev : snapshot;
};

/**
 * App Store billing (StoreKit 2 through expo-iap). Pro is a one-time, non-consumable purchase.
 * The entitlement is cached locally so Pro keeps working offline; whenever the store can be
 * reached it is the source of truth (so a refund removes Pro again).
 */
export const storeProvider: EntitlementProvider = {
  id: 'appstore',
  purchasesAvailable: true,

  async getSnapshot() {
    const snapshot = await withTimeout(refresh(), 5000).catch(readCache);
    return withDeveloper(snapshot);
  },

  async getProducts(): Promise<ProProduct[]> {
    if (!(await connect())) return [];
    const products = await fetchProducts({ skus: PRO_PRODUCT_IDS, type: 'in-app' });
    return (products ?? []).map((p) => ({
      id: p.id,
      displayPrice: p.displayPrice,
      title: ('displayName' in p && p.displayName) || p.title,
    }));
  },

  async purchase(productId): Promise<PurchaseResult> {
    if (!(await connect())) return { status: 'unavailable' };
    return new Promise<PurchaseResult>((resolve) => {
      let settled = false;
      const done = (result: PurchaseResult) => {
        if (settled) return;
        settled = true;
        updated.remove();
        failed.remove();
        resolve(result);
      };
      const updated = purchaseUpdatedListener((purchase) => {
        if (purchase.productId !== productId) return;
        if (purchase.purchaseState === 'pending') {
          done({ status: 'pending' });
          return;
        }
        void (async () => {
          await finishTransaction({ purchase, isConsumable: false }).catch(() => undefined);
          const snapshot = snapshotFor(purchase);
          await writeCache(snapshot);
          done({ status: 'purchased', snapshot });
        })();
      });
      const failed = purchaseErrorListener((error) => {
        if (error.code === ErrorCode.UserCancelled) {
          done({ status: 'cancelled' });
        } else if (error.code === ErrorCode.AlreadyOwned) {
          void refresh()
            .then((snapshot) =>
              done(snapshot.isPro ? { status: 'purchased', snapshot } : { status: 'error', message: error.message }),
            )
            .catch(() => done({ status: 'error', message: error.message }));
        } else {
          done({ status: 'error', message: error.message });
        }
      });
      requestPurchase({ request: { apple: { sku: productId } }, type: 'in-app' }).catch((e: unknown) =>
        done({ status: 'error', message: e instanceof Error ? e.message : String(e) }),
      );
    });
  },

  async restore() {
    try {
      if (await connect()) await restorePurchases();
      return await withDeveloper(await refresh());
    } catch {
      return withDeveloper(await readCache());
    }
  },

  async setDeveloperOverride(isPro) {
    const dev = await localProvider.setDeveloperOverride!(isPro);
    if (dev.isPro) return dev;
    return readCache();
  },

  async clearCache() {
    await settingsRepository.remove('storePro').catch(() => undefined);
    await localProvider.clearCache();
  },
};
