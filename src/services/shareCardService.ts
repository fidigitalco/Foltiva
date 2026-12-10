import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Platform, Share } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH, type ShareImageRef } from '@/components/CardShareImage';
import { SHARE_PAGE_URL } from '@/constants/brand';
import type { Card, Category } from '@/types';
import { buildShareLink } from '@/utils/shareLink';
import { deleteTempFile } from './imageService';

/** The link that lets another Foltiva user add this card (see utils/shareLink). */
export const cardShareLink = (card: Card, category: Category | undefined): string | null =>
  card.barcodeValue
    ? buildShareLink(SHARE_PAGE_URL, {
        name: card.name,
        code: card.barcodeValue,
        format: card.barcodeFormat,
        categoryKey: category && !category.isCustom ? category.key : null,
        color: card.color,
      })
    : null;

/**
 * Shares a card through the system share sheet (WhatsApp, Messages, Instagram, Mail…): a picture of
 * the card with its barcode, made on device from `view`, plus `message` (the number and a link to add
 * it in Foltiva). Nothing goes through a Foltiva server.
 */
export const shareCard = async (view: RefObject<ShareImageRef | null>, card: Card, message: string): Promise<void> => {
  if (Platform.OS === 'web' || !view.current) {
    await Share.share({ message });
    return;
  }
  let uri: string | null = null;
  try {
    // The host view of the new architecture is accepted at runtime; the library's types predate it.
    uri = await captureRef(view.current as unknown as Parameters<typeof captureRef>[0], {
      format: 'png',
      result: 'tmpfile',
      width: SHARE_IMAGE_WIDTH * 3,
      height: SHARE_IMAGE_HEIGHT * 3,
      fileName: `foltiva-${card.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 30) || 'card'}`,
    });
    if (Platform.OS === 'ios') {
      // iOS shares the picture and the text together (the text carries the add-to-Foltiva link).
      await Share.share({ url: uri, message });
    } else if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: card.name });
    } else {
      await Share.share({ message });
    }
  } finally {
    // Give the share sheet a moment to read the file before it is removed.
    const done = uri;
    setTimeout(() => deleteTempFile(done), 60_000);
  }
};
