# Foltiva — Universal Card Wallet

**Every card, one place.**

Foltiva is an offline-first, privacy-focused wallet for loyalty, membership, gym, coffee shop, pharmacy and store cards.
No accounts, no backend, no tracking. Everything lives in a local SQLite database on the device.

## Stack

Expo SDK 58 · React Native 0.88 · TypeScript (strict) · Expo Router · Zustand · Expo SQLite · Expo Camera ·
Expo Image Picker · Reanimated 4 · Lucide · React Native SVG · bwip-js (barcode encoding)

## Run it

```bash
npm install
```

**Expo Go / dev server** (every native module used ships in Expo Go):

```bash
npx expo start
```

Press `i` for the iOS Simulator or `a` for an Android emulator.

**Native development build** (recommended for camera testing on device):

```bash
npx expo run:ios
```

```bash
npx expo run:android
```

Checks:

```bash
npm run typecheck
```

```bash
npx expo-doctor
```

```bash
npm run test:unit
```

## Features

- **Wallet** — greeting, card count, local search (name, category, description, notes; accent/Azerbaijani/Turkish-insensitive),
  favorites carousel, recently added, sort Recent / A–Z, category filter chips, polished empty state, demo cards on first launch.
- **Add Card — three methods** (the old *Custom card* option merged into manual entry, which can create code-less cards)
  - *Scan with camera*: live detection of QR, EAN-13/8, UPC-A/E, Code 128/39/93, ITF-14, Codabar, PDF417, Aztec, Data Matrix,
    with permission states (ask, denied → open Settings), torch, success sheet.
  - *Import from photo*: gallery pick with native crop, real still-image decoding via `expo-camera`'s `scanFromURLAsync`,
    honest fallback to manual entry; optionally keep the photo as card artwork.
  - *Enter manually*: name, code, symbology (auto-suggested for valid EAN/UPC), category, color, description, notes, live preview.
  - Code-less (custom) cards: turn off "This card has a barcode", add logo + artwork. Add a code later via Edit.
- **Card details** — hero card, scannable barcode, copy number, favorite, edit, delete with Undo.
- **Checkout mode** — white fullscreen, max-size code, brightness boosted and restored on exit/background, screen kept awake.
  Image-only cards show their image.
- **Categories** — 10 built-ins with counts, custom categories (name/icon/color), deleting moves cards to *Other*.
- **Settings** — Foltiva Pro status, System/Light/Dark (Dark default), English/Azərbaycanca/Türkçe dropdown, haptics toggle,
  JSON backup export (unencrypted-file warning, share sheet, temp copy deleted) and validated import, remove demo cards,
  **Erase all data**, Privacy, About, version.
- **Card designs** — Classic (free) plus Gradient, Aurora and Carbon (Pro), drawn as vectors with no bundled images.

## Feedback

Settings → *Send feedback*: Idea / Problem / I like it, one-tap topic chips for features not built yet, optional text.
It opens the user's own mail app (no server); card and receipt data are never included. After real use (3 checkout
openings over 3+ days) the wallet asks once "Is Foltiva useful?": 👍 → native store rating sheet, 👎 → feedback form.

## Privacy & monetization

Foltiva is local-first: no account, no backend, no analytics/ads/tracking SDKs, no network requests from app code
(audited; 0 external requests across the e2e flow). Read before shipping:

- [`docs/PRIVACY_POLICY.md`](docs/PRIVACY_POLICY.md): store-ready policy draft (fill in the placeholders, host it).
- [`docs/APP_STORE_PRIVACY.md`](docs/APP_STORE_PRIVACY.md): network audit, data inventory, App Store label, Play Data
  safety, permissions, export/deletion behavior, release checklist. **Android note:** `expo-camera` bundles Google ML
  Kit, which may send usage/performance metrics to Google, so don't claim "no data collected" on Play without checking.
- [`docs/DATA_SECURITY.md`](docs/DATA_SECURITY.md): storage protections, SQLCipher evaluation, local storage vs. OS backups.
- [`docs/MONETIZATION.md`](docs/MONETIZATION.md): Free (10 cards) vs Lifetime Pro, the never-lock-out policy,
  the `EntitlementProvider` abstraction and the RevenueCat vs StoreKit/Play Billing trade-offs. No payments are implemented.

## Barcodes are real

`src/services/barcodeService.ts` validates and canonicalises input per symbology (GS1 check digits appended when omitted and
rejected when wrong; charset checks for Code 39/128, etc.) and renders with bwip-js — a port of the BWIPP reference encoder —
to SVG, drawn black-on-white with spec-compliant quiet zones. Every supported format (and all demo cards) was verified by
rendering the app's SVG to a bitmap and decoding it with ZXing.

## Brand

The logo is a wallet with two bank-style cards tucked into it (a dark card behind, an emerald card with a chip in
front) on a light tile. All variants come from one geometric definition in `scripts/generate-brand.py`, which writes
the SVGs in `assets/brand/` and the app icon PNGs in `assets/`. In the app, `src/components/AppLogo.tsx` draws the
same mark with react-native-svg, and `BrandLockup` adds the "Foltiva" wordmark.

UI colors live in `src/theme/tokens.ts`. Dark is the primary look: background `#101211`, surface `#1C211F`,
elevated `#222825`, borders `#292F2C`, text `#F5F6F5` / `#858B89`, and one emerald accent `#31D6A0` used only for
active states and primary actions.

## Known platform limitation

Decoding barcodes **from a still photo** uses ML Kit on Android (all formats) but Apple's CIDetector on iOS, which only
supports **QR codes**. The app states this on iOS and offers manual entry instead of pretending. Live camera scanning supports
all formats on both platforms.

## Structure

```
src/
  app/         Expo Router routes (thin wrappers)
  screens/     Screen components
  components/  Reusable UI (CardVisual, BarcodeView, TabBar, inputs, lists, toast…)
  database/    SQLite client, migrations (user_version), repositories
  services/    Barcode encoding/validation, scanning, images, backup, haptics
  store/       Zustand stores (wallet, settings, entitlement, toast)
  entitlements/ Plan rules (pure), provider contract, offline local provider
  hooks/       Theme/i18n/category hooks, brightness boost, keep-awake
  i18n/        en / az / tr dictionaries
  theme/       Tokens and provider
  constants/   Categories, colors, barcode formats, demo cards
  types/       Domain types
  utils/       Checksums, color, text, query, confirm, ids
```

Demo cards use sample names with generic monogram artwork and numbers from the GS1 restricted-circulation (2xx) range;
they are not affiliated with any merchant and can be removed in Settings.
