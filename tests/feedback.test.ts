import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildFeedbackEmail, mailtoUrl, shouldShowFeedbackPrompt } from '../src/feedback/rules.ts';

const DAY = 86_400_000;
const now = 100 * DAY;
const base = { presentCount: 5, firstLaunchAt: now - 10 * DAY, answered: false, dismissedAt: null };

test('asks only after real use over several days', () => {
  assert.equal(shouldShowFeedbackPrompt(base, now), true);
  assert.equal(shouldShowFeedbackPrompt({ ...base, presentCount: 2 }, now), false);
  assert.equal(shouldShowFeedbackPrompt({ ...base, firstLaunchAt: now - 1 * DAY }, now), false);
  assert.equal(shouldShowFeedbackPrompt({ ...base, firstLaunchAt: null }, now), false);
});

test('never again once answered; dismissal snoozes 30 days', () => {
  assert.equal(shouldShowFeedbackPrompt({ ...base, answered: true }, now), false);
  assert.equal(shouldShowFeedbackPrompt({ ...base, dismissedAt: now - 5 * DAY }, now), false);
  assert.equal(shouldShowFeedbackPrompt({ ...base, dismissedAt: now - 31 * DAY }, now), true);
});

test('email contains message, topics and device line — no card data fields exist', () => {
  const { subject, body } = buildFeedbackEmail(
    {
      kind: 'idea',
      topics: ['budgets', 'widgets'],
      message: ' More colors ',
      device: { appVersion: '1.0.0', os: 'ios 18', language: 'az' },
    },
    {
      subject: 'Foltiva feedback',
      kind: 'Idea',
      topicsTitle: 'I would like',
      topics: {
        budgets: 'Budgets',
        watch: 'Watch',
        widgets: 'Widgets',
        designs: 'Designs',
        appLock: 'Lock',
        sharing: 'Sharing',
      },
    },
  );
  assert.equal(subject, 'Foltiva feedback · Idea');
  assert.match(body, /^More colors\n\nI would like:\n- Budgets\n- Widgets\n\n—\nFoltiva 1\.0\.0 · ios 18 · az$/);
  assert.equal(mailtoUrl('a@b.c', 'x y', 'ç&'), 'mailto:a@b.c?subject=x%20y&body=%C3%A7%26');
});
