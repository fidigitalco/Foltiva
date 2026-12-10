import * as Clipboard from 'expo-clipboard';
import * as StoreReview from 'expo-store-review';
import { Linking } from 'react-native';

import { FEEDBACK_EMAIL, mailtoUrl } from '@/feedback/rules';

export type SendResult = 'opened' | 'copied';

/**
 * Hands the message to the user's own mail app. Foltiva has no server, so nothing is sent
 * in the background — the user sees the full text and presses Send themselves.
 * If no mail app is available, the text is copied so it can be pasted anywhere.
 */
export const sendFeedback = async (subject: string, body: string): Promise<SendResult> => {
  const url = mailtoUrl(FEEDBACK_EMAIL, subject, body);
  try {
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
      return 'opened';
    }
  } catch {
    // fall through to clipboard
  }
  await Clipboard.setStringAsync(`${FEEDBACK_EMAIL}\n\n${subject}\n\n${body}`);
  return 'copied';
};

/** Shows the native App Store / Google Play rating sheet when the platform allows it. */
export const requestStoreReview = async (): Promise<boolean> => {
  try {
    if (await StoreReview.isAvailableAsync()) {
      await StoreReview.requestReview();
      return true;
    }
  } catch {
    // ignore
  }
  return false;
};

export const canRequestStoreReview = async (): Promise<boolean> => {
  try {
    return await StoreReview.isAvailableAsync();
  } catch {
    return false;
  }
};
