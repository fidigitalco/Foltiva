# Foltiva — Google Play Console: all answers

Everything needed to fill the Play Console for **Foltiva 1.0.0** (package `com.fidigital.foltiva`, versionCode 3).
The answers are based on the code and on the built AAB (its merged manifest was checked in December 2026).

---

## 0. Prompt for an assistant that fills the console

> You are filling the Google Play Console for the app "Foltiva: Card Wallet" (package com.fidigital.foltiva).
> Use ONLY the answers in this document. Do not invent features, do not change wording to make claims stronger, and
> keep every text inside its character limit. If a form asks something this document does not answer, stop and ask me
> instead of guessing. Do not press "Send for review" or "Publish"; stop at the review screen so I can check it.
> Upload files from `store/google-play/` as listed in section 3. Fill the English (en-US) listing and the
> Azerbaijani (az-AZ) translation.

---

## 1. App details (Create app)

| Field | Answer |
| --- | --- |
| App name | `Foltiva: Card Wallet` |
| Default language | English (United States) – en-US |
| App or game | App |
| Free or paid | Free |
| Developer Program Policies / US export laws | Accept (both checkboxes) |

## 2. Main store listing

### English (en-US)

**App name** (max 30): `Foltiva: Card Wallet`

**Short description** (max 80):

```
Loyalty cards, shopping lists and receipts in one offline wallet. No account.
```

**Full description** (max 4000):

```
Foltiva keeps your loyalty, membership and store cards in one place, and helps you shop smarter, without an account and without sending your data anywhere.

YOUR CARDS, READY AT CHECKOUT
• Add a card by scanning its barcode or QR code, by picking a photo, or by typing the number
• Open a card at the till: the barcode fills the screen and the brightness goes up
• Favorites, categories, search and colorful card designs
• Share a card with family as an image or a link

SHOPPING MODE
• Make a shopping list and pick the store you are going to
• See the last price you paid for each item and an estimate of the total
• Get a hint when an item was cheaper at another store
• Tick items off in the store; the store card is one tap away
• Unbought items move to your next list automatically

RECEIPTS AND PRICES
• Save receipts with their items and prices
• Compare a trip with your plan: what you bought, what you missed, what you added
• Follow price changes for the products you buy most

PRIVATE BY DESIGN
• No account, no sign-up, no login
• Everything stays on your phone; Foltiva has no server
• No ads and no tracking
• Works fully offline
• Export a backup file whenever you want, and import it on a new phone
• Erase all data with one tap

Free: up to 10 cards with every core feature.

Available in English, Azerbaijani, Turkish, Russian, Ukrainian, German, French, Spanish, Arabic, Georgian and Kazakh.

Questions or ideas? Write to us from Settings → Send feedback.
```

### Azerbaijani (az-AZ)

**App name** (max 30): `Foltiva: Kart Cüzdanı`

**Short description** (max 80):

```
Endirim kartları, alış siyahısı və çeklər bir yerdə. Hesabsız, oflayn, reklamsız
```

**Full description** (max 4000):

```
Foltiva endirim, üzvlük və mağaza kartlarınızı bir yerdə saxlayır və alış-verişi daha ağıllı edir. Hesab lazım deyil, məlumatlarınız heç yerə göndərilmir.

KARTLARINIZ KASSADA HAZIR
• Kartı barkodunu və ya QR kodunu skan edərək, şəkildən və ya nömrəni yazaraq əlavə edin
• Kassada kartı açın: barkod bütün ekranı tutur, parlaqlıq artır
• Seçilmişlər, kateqoriyalar, axtarış və rəngli kart dizaynları
• Kartı ailənizlə şəkil və ya link kimi paylaşın

ALIŞ-VERİŞ REJİMİ
• Alış siyahısı hazırlayın və gedəcəyiniz mağazanı seçin
• Hər məhsul üçün son ödədiyiniz qiyməti və təxmini cəmi görün
• Məhsul başqa mağazada ucuz olubsa, xəbərdarlıq alın
• Mağazada məhsulları işarələyin, mağaza kartı bir toxunuş uzaqlıqdadır
• Alınmayan məhsullar avtomatik növbəti siyahıya keçir

ÇEKLƏR VƏ QİYMƏTLƏR
• Çekləri məhsulları və qiymətləri ilə saxlayın
• Alış-verişi planla müqayisə edin: nə aldınız, nəyi unutdunuz, nə əlavə etdiniz
• Ən çox aldığınız məhsulların qiymət dəyişikliyini izləyin

MƏXFİLİK ƏSASDIR
• Hesab, qeydiyyat və giriş yoxdur
• Hər şey telefonunuzda qalır, Foltiva-nın serveri yoxdur
• Reklam və izləmə yoxdur
• Tam oflayn işləyir
• İstədiyiniz vaxt ehtiyat nüsxə faylı çıxarın və yeni telefona köçürün
• Bütün məlumatları bir toxunuşla silin

Pulsuz: bütün əsas funksiyalarla 10 karta qədər.

Dillər: Azərbaycan, ingilis, türk, rus, ukrayna, alman, fransız, ispan, ərəb, gürcü və qazax.

Sual və ya təklifiniz var? Ayarlar → Fikir bildir bölməsindən bizə yazın.
```

## 3. Graphics (files in this folder)

| Console field | en-US | az-AZ |
| --- | --- | --- |
| App icon (512×512) | `icon-512.png` | same |
| Feature graphic (1024×500) | `en/feature-graphic.png` | `az/feature-graphic.png` |
| Phone screenshots (upload in order 01→07) | `en/phone-01.png` … `en/phone-07.png` | `az/phone-01.png` … `az/phone-07.png` |
| Tablet screenshots, video | leave empty | leave empty |

## 4. Store settings

| Field | Answer |
| --- | --- |
| App category | **Shopping** (alternative: Productivity) |
| Tags | Shopping list, Loyalty cards, Wallet, Receipts (pick the closest ones Google offers) |
| Contact email | the support address shown in the app (Settings → Send feedback) |
| Phone | leave empty |
| Website | leave empty, or the GitHub Pages site once it is live (section 6) |

## 5. App content (Policy → App content)

### Privacy policy
URL of the hosted `docs/privacy/index.html`. **Not live yet**, see section 6.

### Ads
**No**, my app does not contain ads.

### App access
**All functionality is available without any special access.** (No login, no account.)

### Content rating (IARC questionnaire)
- Email: the support address
- Category: **All other app types** (utility / productivity / shopping)
- Violence, fear, sexuality, language, controlled substances, gambling, crude humor: **No** to all
- Does the app allow users to interact or exchange content with each other? **No** (sharing a card uses the phone's
  own share sheet; there is no chat, profile or user content inside the app)
- Does the app share the user's current location with other users? **No**
- Does the app allow users to purchase digital goods? **No** (Pro is not sold on Android yet)
- Is it a web browser or search engine? **No**

Expected rating: Everyone / PEGI 3 / IARC 3+.

### Target audience and content
- Target age groups: **18 and over** (you may add 13–15 and 16–17; do **not** select anything under 13, which would put
  the app under the Families policy)
- Could the app unintentionally appeal to children? **No**

### News app
**No**

### Government app
**No**

### Financial features
**My app doesn't provide any financial features.** (Loyalty cards and receipts are not payments, loans or banking.)

### Health
**No** health features.

### Advertising ID
**No**, the app does not use an advertising ID. (Checked: the built AAB has no `AD_ID` permission.)

### Data safety
Foltiva itself collects nothing: no server, no analytics, no account. On Android, barcode scanning uses **Google ML Kit**,
which Google documents may send diagnostics to Google. Play counts SDK data, so declare it.
**Check Google's current page first:** https://developers.google.com/ml-kit/android-data-disclosure and copy what it lists.
At the time of writing it lists roughly:

| Question | Answer |
| --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** (because of ML Kit) |
| Is all collected data encrypted in transit? | **Yes** |
| Do you provide a way for users to request that their data be deleted? | **Yes**: Settings → Erase all data; uninstalling also removes everything |
| Data types collected | **App info and performance** → *Diagnostics* (and *Crash logs* if the ML Kit page lists it); **Device or other IDs** if the ML Kit page lists it |
| Collected or shared? | Collected: **Yes**. Shared: **No** |
| Processed ephemerally? | **No** |
| Required or optional? | **Required** (it is part of scanning) |
| Purpose | **Analytics** (Google's own performance metrics for ML Kit) |
| Personal info → Email address | Optional, to match the iOS label: *collected, not shared, optional, purpose: Developer communications*. Feedback is only sent when the user presses Send in their own mail app |
| Location, contacts, photos, files, financial info, messages, app activity, web history | **Not collected** |

Card data, receipts, shopping lists and photos never leave the phone.

### Permissions in the build (for reference, no form)
`CAMERA` (scan codes), `VIBRATE` (haptics), `INTERNET` / `ACCESS_NETWORK_STATE` (added by React Native and Google
libraries, not used by Foltiva's own code), `READ/WRITE_EXTERNAL_STORAGE` (Android 12 and older photo picker),
`BIND_JOB_SERVICE`, `BILLING` (added by the purchase library; nothing is sold on Android yet).
No location, microphone, contacts or advertising ID.

## 6. Before you submit

1. **Host the privacy policy.** GitHub Pages is not enabled for the repo, so both
   `https://fidigitalco.github.io/Kardly/privacy/` and `.../Foltiva/privacy/` return 404. Enable it in GitHub
   → repo **Settings → Pages → Source: Deploy from a branch → `claude/laughing-pascal-mi7o0u`, folder `/docs`**.
   The repo was renamed to `Foltiva`, so the URL becomes `https://fidigitalco.github.io/Foltiva/privacy/`.
   The same site serves the card share page (`/add/`); the app now points at `.../Foltiva/add/` and still
   recognises old `.../Kardly/add/` links when they are scanned.
2. **First release.** Upload `Foltiva-1.0.0.aab` (project root) to **Testing → Internal testing** first, then promote
   to Production. Accept **Play App Signing** when asked.
3. **New personal developer accounts** must run a **closed test with at least 12 testers for 14 days** before
   Production is unlocked. Organization accounts are exempt.
4. **Release notes** (en-US): `First release of Foltiva on Android.`
   (az-AZ): `Foltiva Android üçün ilk buraxılış.`
5. **Countries:** pick all, or start with Azerbaijan, Türkiye and the countries whose languages the app supports.
