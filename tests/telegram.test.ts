import assert from 'node:assert/strict';
import { test } from 'node:test';

import { telegramSupportUrl } from '../src/feedback/telegram.ts';

test('builds the bot link with the kardly start parameter', () => {
  assert.equal(telegramSupportUrl('kardly_support_bot'), 'https://t.me/kardly_support_bot?start=kardly');
  assert.equal(telegramSupportUrl('  @kardly_support_bot '), 'https://t.me/kardly_support_bot?start=kardly');
});

test('no link (row hidden) when the username is empty or not a Telegram username', () => {
  for (const raw of [undefined, '', '   ', '@', 'abc', 'bad name', 'evil.com/x', '1startsWithDigit']) {
    assert.equal(telegramSupportUrl(raw), null);
  }
});

test('reads the username from EXPO_PUBLIC_TELEGRAM_BOT_USERNAME', () => {
  const prev = process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME;
  try {
    delete process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME;
    assert.equal(telegramSupportUrl(), null);
    process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME = 'x_support_bot';
    assert.equal(telegramSupportUrl(), 'https://t.me/x_support_bot?start=kardly');
  } finally {
    if (prev === undefined) delete process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME;
    else process.env.EXPO_PUBLIC_TELEGRAM_BOT_USERNAME = prev;
  }
});
