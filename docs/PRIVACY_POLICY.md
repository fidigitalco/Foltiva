# Foltiva — Privacy Policy

_Last updated: December 2026 · Applies to Foltiva 1.0.0 for iOS and Android_

Foltiva ("the app") is a wallet for loyalty, membership and store cards, published by **fidigital**
("we"). Foltiva is built to work without an account, without our own servers and without collecting your card information.

## 1. Summary

- **No account.** You never sign up or log in.
- **Your cards stay on your device.** Card names, barcode and QR values, photos, categories, favorites and settings are
  stored only in the app's private storage on your phone.
- **No Foltiva server.** We do not operate a backend or cloud sync, and the app does not upload your cards.
- **No tracking or advertising.** The app contains no analytics, advertising or tracking SDKs.
- **We never sell your data.** We don't receive your card data, so we cannot sell or share it.

## 2. Information stored on your device

| Data | Purpose | Where it lives |
| --- | --- | --- |
| Cards: name, barcode/QR value and format, color, design, description, notes, favorite flag, dates | Show and present your cards | Local SQLite database in the app's private storage |
| Card photos and logos you add | Card artwork | App's private document folder |
| Custom categories | Organize cards | Local database |
| Receipts you scan or enter: store, date, total, currency, line items and prices | Spending history and price changes | Local database |
| Shopping lists: items, quantities, the chosen store and which receipt closed the trip | Shopping lists and plan-versus-receipt comparison | Local database |
| Preferences: theme, language, haptics, sort order, checkout orientation | Remember your settings | Local database |

This information is not transmitted to us or to any third party by the app.

## 3. Camera and photos

- **Camera** is used only while the scanner is open, to read a barcode or QR code. No photos or video are recorded or
  stored. Only the code value you choose to save is kept.
- **Photos.** When you choose "Import from photo" or add card artwork, the app reads only the image you pick, using the
  system photo picker. It does not browse or upload your photo library. An image is copied into the app's private
  storage only if you keep it as card artwork.
- **Receipts.** When you scan a receipt, the text is read on your device with Apple's built-in text recognition
  (Vision framework). The receipt image is used only to read it and is then deleted; only the details you confirm
  (store, date, total, items, prices) are saved in the local database. Receipts are never uploaded.
- **Sharing a card.** When you tap *Share* on a card, Foltiva makes a picture of that card (name, barcode or number)
  on your device and hands it, with a short text, to the system share sheet. The text contains a link that lets the
  recipient add the card to their own Foltiva. The card details are in the part of the link after `#`, which browsers
  do not send to the web server, so the link page (hosted on GitHub Pages) never receives them. The picture and link
  go only to the app and person you choose; Foltiva does not receive or keep a copy.

You can withdraw camera or photo access at any time in your phone's settings. Manual entry keeps working without it.

## 4. Barcode scanning on Android (Google ML Kit)

On Android, Foltiva reads barcodes with Google's **ML Kit** barcode-scanning library, which runs on the device. Camera
images and decoded codes are processed locally. According to Google, ML Kit may contact Google servers to receive updates
and may send usage and performance metrics about the library to Google. That collection is performed by Google under
[Google's terms and privacy policy](https://policies.google.com/privacy); Foltiva does not receive this data. On iOS,
scanning uses Apple's on-device frameworks and an open-source decoder.

## 5. Backups

**Backup files you export.** "Export backup" creates a JSON file that contains your cards and photos and opens your
phone's share sheet. The file is **not encrypted**; anyone who has it can read it. It goes only where you send it
(for example Files, AirDrop or e-mail), and those destinations are governed by their own providers' terms. Foltiva deletes
its own temporary copy after sharing.

**Your phone's device backup.** If iCloud Backup (iOS) or Google device backup (Android) is turned on, your phone's
operating system may include Foltiva's local data in that backup, so your cards can be restored on a new phone. These
backups are created, stored and protected by Apple or Google under your account. We cannot access them. You control
them in your phone's settings.

## 6. Your choices: access, export and deletion

- **Access and export:** Settings → *Export backup*.
- **Delete everything:** Settings → *Erase all data* permanently deletes all cards, photos, custom categories and
  settings from the device. Uninstalling the app also deletes its local data.
- Erasing does not delete backup files you exported earlier or your phone's iCloud/Google device backups; delete those
  where you stored them.

Because we hold no personal data about you, we cannot look up, export or delete data on our side: everything is under
your control on your device.

## 7. Feedback and ratings

- **Feedback.** *Settings → Send feedback* opens **your own e-mail app** with a pre-written message to the developer's
  feedback address shown in the app. Nothing is sent until you press Send in your mail app, and you can read and edit
  everything first. The message contains only what you typed and the topics you selected, plus, if you leave the option
  on, the app version, operating-system version and app language. **Card and receipt data are never included.** If you
  send it, we receive your e-mail address and message. We use them only to read your feedback and reply, and we delete
  them on request.
- **Ratings.** Foltiva may ask "Is Foltiva useful to you?" once, after you have used it for a while. Tapping *Yes* shows
  Apple's or Google's own rating sheet. Your rating is handled by the store. The counters that decide when to ask (how
  many times you opened checkout mode, first-launch date) are stored only on your device.

## 8. In-app purchase (Foltiva Pro)

Foltiva offers an optional one-time "Foltiva Pro" purchase. Payment is processed entirely by Apple (App Store) or Google
(Google Play) under their terms; we never receive your name, payment details or Apple/Google account information. The app
asks the store whether Pro was purchased and remembers the answer on your device. There is no Foltiva server and no
third-party purchase-validation service.

## 9. Children

Foltiva is not directed at children and does not knowingly collect personal information from anyone.

## 10. Security

Your data is protected by your device's built-in encryption and the app's private storage sandbox. Deleted records are
overwritten in the database (SQLite `secure_delete`). Protect your phone with a passcode, and store exported backup files
safely.

## 11. Changes

If this policy changes, we will update the date above and describe the change in the app's release notes.

## 12. Contact

**fidigital** · [appguard2026@gmail.com](mailto:appguard2026@gmail.com)
