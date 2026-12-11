/**
 * Telegram support bot link — dependency-free so it can be unit-tested in Node.
 *
 * The bot's username comes from EXPO_PUBLIC_TELEGRAM_BOT_USERNAME (without "@"); it is never
 * written in code. Empty or not a valid Telegram username = no link, and the Settings row is hidden.
 */

export const TELEGRAM_START_PARAM = 'kardly';

const USERNAME = /^[A-Za-z][A-Za-z0-9_]{3,31}$/;

export const telegramSupportUrl = (
  raw: string | undefined = process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME,
): string | null => {
  const name = raw?.trim().replace(/^@/, '') ?? '';
  return USERNAME.test(name) ? `https://t.me/${name}?start=${TELEGRAM_START_PARAM}` : null;
};
