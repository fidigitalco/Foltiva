# Foltiva — App Store & Google Play privacy readiness

This document is the evidence behind every privacy statement in the app (`Settings → Privacy`) and in
`docs/PRIVACY_POLICY.md`. **Re-run the audit below for every release.** Do not answer store questionnaires from memory.

## 1. Network audit (December 2026, Foltiva 1.0.0)

| Check | Method | Result |
| --- | --- | --- |
| App source makes no network calls | `grep -rnE "fetch\(|XMLHttpRequest|WebSocket|axios|sendBeacon|https?://" src` (i18n text excluded) | **None found** |
| No analytics, ads, crash, attribution or remote-config SDKs | `package.json` and `node_modules` scan for firebase, analytics, sentry, segment, amplitude, mixpanel, bugsnag, revenuecat, expo-updates, expo-insights | **None installed** |
| No over-the-air update client | `expo-updates` not installed, so the release build never contacts an update server | **Confirmed** |
| Runtime requests in the full e2e flow (27 steps: add, scan screens, present, backup import, Pro, privacy, erase) | Playwright logs every request that isn't to the local dev server | **0 external requests** (web build) |
| Native Android dependencies | `node_modules/*/android/build.gradle` | **See ML Kit note below** |
| Native iOS dependencies | `*.podspec` | ZXingObjC (offline decoder), SDWebImageWebPCoder (offline codec). No networking SDKs. |

**ML Kit note (Android only).** `expo-camera` bundles `com.google.mlkit:barcode-scanning` and
`com.google.android.gms:play-services-code-scanner`. Google documents that ML Kit APIs may contact Google servers for
updates and send **usage and performance metrics** to Google. Foltiva never passes card data to ML Kit beyond the
on-device camera frames it decodes. **Consequence:** on Google Play, do not answer "No data collected" until you have
checked Google's current *ML Kit data disclosure* guidance for the Data safety form. On iOS this note does not apply.

Notes:
- `android.permission.INTERNET` is still declared by React Native/Expo modules. Its presence does not mean the app makes
  requests: the audit above shows the app's own code makes none.
- `expo-file-system` links OkHttp for download APIs that Foltiva never calls.
- Development builds connect to the Metro bundler. That applies only to debug builds, never to store builds.

## 2. Data inventory

| Data | Stored | Leaves the device? | Notes |
| --- | --- | --- | --- |
| Card name, barcode/QR value, format | SQLite `foltiva.db` (app sandbox) | No, unless the user exports a backup or the OS device backup includes it | Never sent by the app |
| Card photo / logo | `Documents/card-images/` | Same as above | Copied only when the user keeps an image |
| Categories, favorites, notes, dates, design | SQLite | Same as above | |
| Preferences (theme, language, haptics, sort, rotation) | SQLite `settings` table | Same as above | |
| Camera frames | Memory only, while the scanner is open | No (iOS). Android: decoded by on-device ML Kit; see note | Never written to disk |
| Picked photo for code detection | Temporary picker copy | No | Persisted only if kept as artwork |
| Exported backup JSON | Temp cache file, deleted after sharing and swept at launch | Only where the user sends it | **Unencrypted**; the user is warned before export |
| Feedback message | Not stored by the app; composed in the user's mail app (`mailto:`) | Only if the user presses Send in their mail app | Typed text, chosen topics, optional app version / OS / language. Never card or receipt data |
| Feedback-prompt counters (present count, first launch, answered/dismissed) | SQLite `settings` | No | Decide when to ask "Is Foltiva useful?" |
| Purchase / entitlement | Not collected today | n/a | Store billing not implemented yet. See `docs/MONETIZATION.md` |
| Identifiers, location, contacts, usage analytics, diagnostics | **Not collected by Foltiva** | n/a | |

## 3. Apple App Store: App Privacy ("nutrition label")

Based on the audit above, for the current build:

- **Data Used to Track You:** None.
- **Data Linked to You:** None.
- **Data Not Linked to You:** None collected by the developer.
- Suggested answer: **"Data Not Collected"**. Apple defines "collect" as transmitting data off the device in a way that
  lets you or third-party partners access it beyond real-time servicing. Foltiva's iOS build transmits nothing.
- **Feedback e-mail:** sent from the user's own mail app, outside Foltiva, only when they choose to. To be
  conservative, declare **Contact Info → Email Address** (purpose: *App Functionality / Customer Support*, not linked to
  tracking).
- `expo-store-review` only asks the OS to show its native rating sheet. The app sends nothing.
- **Re-evaluate before release** if any SDK is added (especially purchases/RevenueCat, crash reporting or analytics).

**Privacy manifest.** `app.json → expo.ios.privacyManifests` declares `NSPrivacyTracking: false`, no tracking domains, no
collected data types, and required-reason API entries (UserDefaults `CA92.1`, FileTimestamp `C617.1/0A2A.1/3B52.1`,
SystemBootTime `35F9.1`, DiskSpace `E174.1/85F4.1`) commonly needed by React Native and Expo. Expo modules ship their own
manifests. After `eas build`, generate Xcode's **Privacy Report** for the archive and confirm that every listed API has a
reason.

**Export compliance.** `ITSAppUsesNonExemptEncryption` is `false`: the app uses no encryption beyond what the OS provides.

## 4. Google Play: Data safety form

| Question | Answer for the current build |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Developer:** no. **SDK:** ML Kit (see note). Check Google's ML Kit data-disclosure page and declare what it lists (typically app performance / diagnostics data, collected by Google) |
| Is all user data encrypted in transit? | No user data is transmitted by Foltiva. If declaring ML Kit data, Google transmits it over HTTPS |
| Do you provide a way for users to request that their data is deleted? | Yes: in-app **Settings → Erase all data**. Uninstalling also deletes everything |
| Account creation | None |
| Ads | **No ads** |

Also complete the **Ads declaration** (no ads), the **Target audience** (not directed at children) and the **Privacy
policy URL** (host `docs/PRIVACY_POLICY.md`).

## 5. Permissions

| Platform | Permission | Why | When requested | If denied |
| --- | --- | --- | --- | --- |
| iOS | `NSCameraUsageDescription` | Scan barcodes / QR codes | First time the scanner opens | Scanner shows an explanation + "Enter manually"; everything else works |
| iOS | `NSPhotoLibraryUsageDescription` | Read a photo the user picks (code detection / artwork) | Uses the system photo picker; on iOS 14+ normally no prompt | Manual entry still works |
| Android | `CAMERA` | Scan barcodes / QR codes | First time the scanner opens | Same as iOS |
| Android | `READ/WRITE_EXTERNAL_STORAGE` (maxSdk 32) | Legacy photo picking on Android ≤ 12 | System picker | — |
| Android | `VIBRATE` | Haptic feedback (toggle in Settings) | Normal permission, no prompt | — |
| Android | `INTERNET` | Declared by RN/Expo; not used by Foltiva | — | — |

**Explicitly blocked** (`app.json → android.blockedPermissions`): `RECORD_AUDIO`, `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`,
`READ_MEDIA_AUDIO`, `READ_MEDIA_VISUAL_USER_SELECTED`, `ACCESS_MEDIA_LOCATION`, `SYSTEM_ALERT_WINDOW`, `WRITE_SETTINGS`
(Foltiva only changes brightness for its own window, which needs no permission). No microphone or location permission
is ever requested.

> Fixed during this audit: the image-picker plugin had `cameraPermission: false`. That makes Expo add
> `android.permission.CAMERA` to the *blocked* list, which would have silently broken the scanner on Android builds.
> It now carries the camera explanation instead. Verified with `npx expo config --type introspect`.

**Permission strings (shipped):**

- Camera: *"Foltiva uses the camera to scan the barcode or QR code on your loyalty and membership cards. Scanning happens on
  your device; nothing is recorded or uploaded."*
- Photos: *"Foltiva reads only the photo you choose, to find a card's barcode or use it as card artwork. Photos stay on your
  device."*

## 6. Data export and deletion behavior

| Action | What happens |
| --- | --- |
| Export backup | A warning explains that the file is unencrypted → JSON written to a temp cache file → system share sheet → temp file deleted. Leftover temp files are swept at every launch |
| Import backup | File ≤ 50 MB, strictly validated (unknown fields dropped, colors/formats/designs whitelisted). The picker's cached copy is deleted after reading. Importing beyond the free limit is allowed: it restores the user's own data |
| Delete a card | Row deleted. Photo files kept ~6 s for *Undo*, then removed |
| Erase all data | Deletes all cards, custom categories, settings, cached entitlement and every stored image, sweeps temp backups, then `wal_checkpoint(TRUNCATE)` + `VACUUM` so nothing remains in free pages or the WAL. Demo cards are not re-seeded |
| Uninstall | The OS removes the app sandbox (database and images) |
| Not affected by erase | Backup files the user exported; iCloud/Google device backups (managed by the OS under the user's account) |

## 7. Release checklist

1. Re-run the network audit (section 1) and `npm run test:unit`.
2. `npx expo config --type introspect` → confirm the Android permissions and blocked list, and the iOS usage strings.
3. Build with EAS, generate the Xcode Privacy Report, and inspect the merged `AndroidManifest.xml`.
4. If any dependency changed, update this file, the in-app Privacy screen and the privacy policy **before** submitting.
5. Host the privacy policy and fill in its placeholders.
