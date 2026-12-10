# Foltiva — Monetization architecture (Freemium + Lifetime Pro)

Status: **prepared, not selling.** No payment processing is implemented. Release builds show Pro as "coming soon";
development builds run a simulated purchase (`localProvider`) with a placeholder price of $4.99.

## Plans

| | Free | Pro (one-time, lifetime) — **$4.99** |
| --- | --- | --- |
| Cards | Up to **10** (demo cards don't count) | Unlimited |
| Barcode & QR scanning, photo import, manual and code-less cards, search, categories | ✓ | ✓ |
| Offline, local backup export/import | ✓ | ✓ |
| Card designs | Classic | Classic + Gradient, Aurora, Carbon |
| Custom card looks (card icon, any hex color) | — | ✓ |
| Extra card/category colors and icons | — | ✓ |
| Balance tracking + balance history | — | ✓ |

**Future:** iCloud sync — only after its running cost and technical constraints are worked out; it may be priced
separately from Lifetime Pro.

Rules live in one dependency-free module, `src/entitlements/plans.ts`, which is covered by `tests/plans.test.ts`
(`npm run test:unit`).

## Never-lock-out policy

Limits only gate **creating** new cards and **choosing** premium options. With or without Pro, a user can always
**view, present, edit, favorite, export, import and delete** every card they have.

- Free user above 10 cards (after a downgrade, refund or restore): every card stays. *Add card* shows "Free card limit
  reached" with a link to Pro.
- A card saved with a Pro design keeps rendering that design. In the editor, that design stays selectable for that
  card; other Pro designs show a lock.
- **Backup import is never blocked** by the limit: it restores the user's own data.
- Enforcement points: `AddMethodScreen` (UI), `CategoryCardsScreen` (UI), and `walletStore.addCard` (throws
  `CardLimitError`; this is the real guard).

## Entitlement abstraction

```
src/entitlements/
  plans.ts                 pure plan rules (limits, designs, features)
  types.ts                 EntitlementProvider / EntitlementSnapshot / PurchaseResult
  providers/localProvider  current provider: sells nothing, no network; dev-only "simulate Pro"
  index.ts                 `entitlementProvider` = the single switch point
src/store/entitlementStore.ts   app-wide { isPro, source, purchasesAvailable, purchaseLifetime, restore }
```

Screens only read `useEntitlementStore().isPro`. To add billing, implement `EntitlementProvider` and return it from
`src/entitlements/index.ts`. No screen changes are needed.

Provider requirements:

1. `getSnapshot()` must resolve **offline** from a local cache (e.g. the last verified entitlement in the `settings`
   table), so Pro works in airplane mode. Re-verify opportunistically when the store is reachable.
2. `purchase()` maps store outcomes to `purchased | cancelled | pending | error`.
3. `restore()` is mandatory: both stores require a visible *Restore purchases* (already on the Pro screen).
4. `clearCache()` is called by *Erase all data*. The real purchase stays restorable from the store account.
5. Product id: `com.fidigitalco.foltiva.pro` (`PRO_LIFETIME_PRODUCT_ID`). iOS: non-consumable. Android: one-time in-app
   product.

The developer "simulate Pro" switch works only when `__DEV__` is true. Release builds ignore it.

## Integration options

| Option | Pros | Privacy impact |
| --- | --- | --- |
| **StoreKit 2 + Google Play Billing directly** (e.g. via `expo-iap` / `react-native-iap`, or a small native module) | No third party besides Apple/Google; local receipt and transaction verification (StoreKit 2 JWS) | Purchases are handled by the stores. A server-less, on-device check is possible but less tamper-proof. Store labels: *Purchases* data is handled by Apple/Google, not by you |
| **RevenueCat** | Fastest; cross-platform entitlements; refunds/webhooks handled | **Adds a third-party network service.** RevenueCat receives an anonymous app user ID, purchase receipts and device/platform info. You must declare *Purchases* (and identifiers) in the App Store label and the Play Data safety form, update `PRIVACY_POLICY.md` §7, the in-app Privacy screen ("No third-party…") and the privacy manifest |

Either option needs a development build (native code). It does not run in Expo Go. Before launch, run
`npx expo install <package>`, then `eas build --profile development`.

## Paywall UX (implemented)

- `Settings → Foltiva Pro`: shows "x of 10 free cards used" or "Active".
- `/pro` modal: features (planned ones marked *Coming soon*), Free-forever list, never-locked promise, disabled
  "Lifetime Pro — coming soon" button, Restore purchases.
- Locked design tap, the limit banner and the store guard all route to `/pro`.
