import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';

import { BUILT_IN_CATEGORIES, OTHER_CATEGORY_ID } from '@/constants/categories';
import { recognizeCard } from '@/utils/cardRecognition';
import { readPkpass, type WalletPass } from '@/utils/pkpass';

/** Passes are small (a JSON file and a few images); anything huge is not a pass. */
const MAX_PASS_BYTES = 10 * 1024 * 1024;

export type PassImport =
  { ok: true; pass: WalletPass; categoryId: string } | { ok: false; error: 'invalid' | 'noCode' | 'io' };

const fromBytes = (bytes: Uint8Array): PassImport => {
  const result = readPkpass(bytes);
  if (!result.ok) return result;
  const lines = result.pass.texts.map((text) => ({ text, confidence: 1, height: 0.1, top: 0 }));
  const { categoryKey } = recognizeCard(lines);
  const categoryId = BUILT_IN_CATEGORIES.find((c) => c.key === categoryKey)?.id ?? OTHER_CATEGORY_ID;
  return { ok: true, pass: result.pass, categoryId };
};

/** Copies handed to us (share sheet Inbox, picker cache) are deleted once read. */
const isOurCopy = (file: File) => file.uri.startsWith(Paths.cache.uri) || file.uri.includes('/Inbox/');

/** Reads a .pkpass from a file URL (e.g. shared to the app with "Open in Foltiva"). */
export const importPassFromUri = async (uri: string): Promise<PassImport> => {
  let file: File;
  try {
    file = new File(uri);
  } catch {
    return { ok: false, error: 'io' };
  }
  try {
    if (file.size > MAX_PASS_BYTES) return { ok: false, error: 'invalid' };
    return fromBytes(await file.bytes());
  } catch {
    return { ok: false, error: 'io' };
  } finally {
    try {
      if (file.exists && isOurCopy(file)) file.delete();
    } catch {
      // Best-effort cleanup.
    }
  }
};

/** Lets the user choose a .pkpass from Files. Null when cancelled. */
export const pickPassFile = async (): Promise<PassImport | null> => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/vnd.apple.pkpass', 'com.apple.pkpass', 'application/zip', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  if (asset.file) return fromBytes(new Uint8Array(await asset.file.arrayBuffer()));
  return importPassFromUri(asset.uri);
};
