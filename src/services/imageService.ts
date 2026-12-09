import { Directory, File, Paths } from 'expo-file-system';

import { createId } from '@/utils/id';

const imagesDir = () => new Directory(Paths.document, 'card-images');

const ensureDir = () => {
  const dir = imagesDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

const extensionOf = (uri: string) => {
  const match = /\.(jpe?g|png|webp|heic|gif)(?:\?|$)/i.exec(uri);
  return match ? match[1]!.toLowerCase().replace('jpeg', 'jpg') : 'jpg';
};

/** True for images already living in Foltiva's private storage. */
export const isManagedImage = (uri: string | null | undefined): boolean => !!uri && uri.startsWith(imagesDir().uri);

/**
 * Copies a picked image (which may live in a temporary cache) into the app's
 * document directory so it survives restarts and cache purges.
 */
export const persistImage = async (sourceUri: string): Promise<string> => {
  if (isManagedImage(sourceUri)) return sourceUri;
  const dir = ensureDir();
  const target = new File(dir, `${createId('img')}.${extensionOf(sourceUri)}`);
  const source = new File(sourceUri);
  await source.copy(target);
  return target.uri;
};

/** Deletes a temporary file (e.g. a camera still taken only to read a card). Never throws. */
export const deleteTempFile = (uri: string | null | undefined): void => {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Best-effort cleanup; the OS clears the cache folder anyway.
  }
};

export const deleteImage = (uri: string | null | undefined): void => {
  if (!isManagedImage(uri)) return;
  try {
    const file = new File(uri!);
    if (file.exists) file.delete();
  } catch {
    // Best-effort cleanup; a stale file is harmless.
  }
};

/** Deletes every image Foltiva stored (used by "Erase all data"). */
export const deleteAllImages = (): void => {
  try {
    const dir = imagesDir();
    if (dir.exists) dir.delete();
  } catch {
    // Not available on every platform (e.g. web); nothing to clean up there.
  }
};

export const readImageBase64 = async (uri: string | null): Promise<string | null> => {
  if (!uri) return null;
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    const bytes = await file.bytes();
    return `${extensionOf(uri)}:${bytesToBase64(bytes)}`;
  } catch {
    return null;
  }
};

export const writeImageBase64 = (data: string | null | undefined): string | null => {
  if (!data) return null;
  const sep = data.indexOf(':');
  if (sep < 1) return null;
  const ext = data.slice(0, sep).replace(/[^a-z]/g, '') || 'jpg';
  try {
    const dir = ensureDir();
    const file = new File(dir, `${createId('img')}.${ext}`);
    file.create();
    file.write(base64ToBytes(data.slice(sep + 1)));
    return file.uri;
  } catch {
    return null;
  }
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const bytesToBase64 = (bytes: Uint8Array): string => {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]! + B64[(n >> 6) & 63]! + B64[n & 63]!;
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i]! << 16;
    out += `${B64[(n >> 18) & 63]}${B64[(n >> 12) & 63]}==`;
  } else if (rest === 2) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8);
    out += `${B64[(n >> 18) & 63]}${B64[(n >> 12) & 63]}${B64[(n >> 6) & 63]}=`;
  }
  return out;
};

const base64ToBytes = (b64: string): Uint8Array => {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const lookup = new Uint8Array(128);
  for (let i = 0; i < B64.length; i += 1) lookup[B64.charCodeAt(i)] = i;
  const len = Math.floor((clean.length * 3) / 4);
  const out = new Uint8Array(len);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = lookup[clean.charCodeAt(i)]!;
    const b = lookup[clean.charCodeAt(i + 1)] ?? 0;
    const c = lookup[clean.charCodeAt(i + 2)] ?? 0;
    const d = lookup[clean.charCodeAt(i + 3)] ?? 0;
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (p < len) out[p++] = (n >> 16) & 255;
    if (p < len) out[p++] = (n >> 8) & 255;
    if (p < len) out[p++] = n & 255;
  }
  return out;
};
