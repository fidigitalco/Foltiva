# Foltiva — Local data storage & security evaluation

## Where data lives

| Item | Location | Notes |
| --- | --- | --- |
| Database | `expo-sqlite` → `foltiva.db` in the app sandbox (iOS: `Documents/SQLite/`; Android: app-private files directory) | WAL mode; `secure_delete = ON` |
| Card images | `Paths.document/card-images/` | Copied from the picker only when kept |
| Temporary backup | `Paths.cache/foltiva-backup-YYYY-MM-DD.json` | Deleted after the share sheet closes; swept at launch |

Nothing is written to shared/external storage, the clipboard (except when the user taps *Copy*) or any remote location.

## Protections in place

1. **OS sandbox.** Other apps can't read Foltiva's files on non-jailbroken / non-rooted devices.
2. **Device encryption at rest.** iOS Data Protection (default class *Complete Until First User Authentication*) and
   Android file-based encryption encrypt the sandbox with keys tied to the device and passcode.
3. **`PRAGMA secure_delete = ON`.** Deleted rows are overwritten with zeros instead of lingering in free pages.
4. **Erase all data** runs `wal_checkpoint(TRUNCATE)` + `VACUUM` after deleting, so no remnants stay in the WAL file
   or free pages.
5. **Backup hygiene.** The user is warned that exports are unencrypted, the temporary copy is deleted after sharing and
   stale copies are swept at startup. On import, the picker's cached copy is deleted after reading. The size cap is
   50 MB and the content is validated against strict whitelists.
6. **Minimal permissions.** Camera only, plus the system photo picker. Microphone, media-library, location, overlay
   and system-settings permissions are explicitly blocked (see `APP_STORE_PRIVACY.md`).

## Evaluated, not enabled (and why)

### Encrypting the SQLite database (SQLCipher)

`expo-sqlite` can be built with SQLCipher (`["expo-sqlite", { "useSQLCipher": true }]` + `PRAGMA key`). We
**deliberately did not enable it in 1.0**:

- **Threat model.** Loyalty barcodes are low-sensitivity: they are printed on plastic cards and shown at checkout.
  The OS already encrypts the sandbox at rest, so SQLCipher would mainly add protection on compromised (rooted or
  jailbroken) devices, or against someone who can read an unencrypted device backup.
- **Key custody.** The key would live in the Keychain/Keystore on the same device (`expo-secure-store`). If it is stored
  as `ThisDeviceOnly`, restoring an iCloud/Google device backup on a new phone yields a database that can't be opened:
  the user loses their cards. If it is stored as migratable, the protection gain over OS encryption is small.
- **Cost.** Larger binary, a one-time migration of existing databases, and harder support and debugging.

**Recommended path:** add an optional *App lock* (Face ID / fingerprint via `expo-local-authentication`) as a Pro or
settings feature. Consider SQLCipher only together with an explicit, user-visible key-recovery story.

### Encrypted backup files

A password-protected export (e.g. AES-GCM with a PBKDF2/Argon2 key) is a good future addition. It needs a vetted crypto
implementation (Expo's `expo-crypto` provides hashing and random bytes, but no authenticated encryption), so for now the
user is clearly warned that the file is plain JSON.

### Opting out of OS device backups

`app.json → android.allowBackup` is explicitly `true`, and iOS backs up `Documents/` by default. We keep OS backups
**on**, so that users don't lose their wallet when they change phones. These backups are encrypted and managed by
Apple/Google under the user's account, and the in-app Privacy screen discloses this. To exclude Foltiva data instead,
set `allowBackup: false` (Android) and mark the database and images as excluded from backup on iOS (requires a config
plugin setting `NSURLIsExcludedFromBackupKey`). Then update the Privacy screen and the policy.

## Local storage vs. operating-system backups (wording used in the app)

- **Local storage:** Foltiva's private files on this phone. Fully controlled by the app; removed by *Erase all data* or
  by uninstalling.
- **Exported backup file:** a copy the user creates and sends somewhere. Foltiva no longer controls it.
- **OS device backup (iCloud / Google):** a snapshot taken by the phone's operating system, under the user's account.
  Foltiva can't read, change or delete it.
