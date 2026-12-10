/**
 * When to ask "Is Foltiva useful to you?" — dependency-free so it can be unit-tested in Node.
 *
 * People rarely open a feedback page on their own. We ask once, at a good moment: after the app has
 * proven useful (cards shown at checkout a few times, over several days), never during a task,
 * and never again once answered. A dismissal snoozes the question for a while.
 */

export const FEEDBACK_EMAIL = 'appguard2026@gmail.com';

export const PROMPT_MIN_PRESENTS = 3;
export const PROMPT_MIN_DAYS = 3;
export const PROMPT_SNOOZE_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export interface PromptState {
  /** How many times a card was opened in checkout mode. */
  presentCount: number;
  /** First launch (epoch ms), or null if unknown. */
  firstLaunchAt: number | null;
  /** True once the user tapped 👍 or 👎. */
  answered: boolean;
  /** Last time the user closed the prompt without answering. */
  dismissedAt: number | null;
}

export const shouldShowFeedbackPrompt = (s: PromptState, now: number): boolean => {
  if (s.answered) return false;
  if (s.presentCount < PROMPT_MIN_PRESENTS) return false;
  if (s.firstLaunchAt === null || now - s.firstLaunchAt < PROMPT_MIN_DAYS * DAY) return false;
  if (s.dismissedAt !== null && now - s.dismissedAt < PROMPT_SNOOZE_DAYS * DAY) return false;
  return true;
};

export type FeedbackKind = 'idea' | 'problem' | 'praise';

/** Ideas not built yet. Keep this list to things Foltiva doesn't already do. */
export const FEATURE_TOPICS = ['widgets', 'appLock', 'sharing', 'budgets', 'designs', 'watch'] as const;
export type FeatureTopic = (typeof FEATURE_TOPICS)[number];

export interface FeedbackDraft {
  kind: FeedbackKind;
  topics: FeatureTopic[];
  message: string;
  /** App version, OS and language — never card data. Null when the user turned it off. */
  device: { appVersion: string; os: string; language: string } | null;
}

/** Builds a plain-text e-mail. Labels are passed in already translated. */
export const buildFeedbackEmail = (
  draft: FeedbackDraft,
  labels: { subject: string; kind: string; topics: Record<FeatureTopic, string>; topicsTitle: string },
): { subject: string; body: string } => {
  const lines: string[] = [];
  if (draft.message.trim()) lines.push(draft.message.trim(), '');
  if (draft.topics.length) {
    lines.push(`${labels.topicsTitle}:`);
    for (const t of draft.topics) lines.push(`- ${labels.topics[t]}`);
    lines.push('');
  }
  if (draft.device) {
    lines.push('—', `Foltiva ${draft.device.appVersion} · ${draft.device.os} · ${draft.device.language}`);
  }
  return { subject: `${labels.subject} · ${labels.kind}`, body: lines.join('\n').trim() };
};

export const mailtoUrl = (to: string, subject: string, body: string): string =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
