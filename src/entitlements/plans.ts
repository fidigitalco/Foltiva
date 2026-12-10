/**
 * Plan rules for Foltiva Free and Foltiva Pro.
 *
 * This module is intentionally dependency-free (no React Native, no store) so the rules can be
 * unit-tested in plain Node and reused by any future billing provider.
 *
 * Core policy: limits only ever gate *creating new* cards or *choosing* premium options.
 * Existing cards are never hidden, locked, deleted or made read-only — including after a downgrade.
 */

export const FREE_CARD_LIMIT = 10;

/** Store product identifier for the one-time "Lifetime Pro" purchase (configure the same id in App Store Connect / Play Console). */
export const PRO_LIFETIME_PRODUCT_ID = 'com.fidigitalco.foltiva.pro';

export type PlanTier = 'free' | 'pro';

export type ProFeature =
  'unlimitedCards' | 'premiumDesigns' | 'customLooks' | 'colorsIcons' | 'balanceTracking' | 'balanceHistory';

/** `available` features are implemented today; `planned` ones are announced but not built yet. */
export const PRO_FEATURES: readonly { id: ProFeature; status: 'available' | 'planned' }[] = [
  { id: 'unlimitedCards', status: 'available' },
  { id: 'premiumDesigns', status: 'available' },
  { id: 'customLooks', status: 'available' },
  { id: 'colorsIcons', status: 'available' },
  { id: 'balanceTracking', status: 'available' },
  { id: 'balanceHistory', status: 'available' },
];

export type CardDesign = 'classic' | 'gradient' | 'aurora' | 'carbon';

export const CARD_DESIGNS: readonly { id: CardDesign; tier: PlanTier }[] = [
  { id: 'classic', tier: 'free' },
  { id: 'gradient', tier: 'pro' },
  { id: 'aurora', tier: 'pro' },
  { id: 'carbon', tier: 'pro' },
];

export const DEFAULT_CARD_DESIGN: CardDesign = 'classic';

export const isCardDesign = (value: unknown): value is CardDesign => CARD_DESIGNS.some((d) => d.id === value);

export const tierOf = (isPro: boolean): PlanTier => (isPro ? 'pro' : 'free');

/** Demo cards are sample content and never count toward the free limit. */
export const countsTowardLimit = (card: { isDemo: boolean }): boolean => !card.isDemo;

export const countLimitedCards = (cards: readonly { isDemo: boolean }[]): number =>
  cards.reduce((n, c) => (countsTowardLimit(c) ? n + 1 : n), 0);

/** Maximum number of user cards for a plan, or `null` for unlimited. */
export const cardLimitFor = (isPro: boolean): number | null => (isPro ? null : FREE_CARD_LIMIT);

/** Whether one more card may be created. Never consulted for viewing, editing, presenting or deleting. */
export const canAddCard = (limitedCount: number, isPro: boolean): boolean => isPro || limitedCount < FREE_CARD_LIMIT;

/** Free slots left, or `null` when unlimited. Never negative. */
export const remainingSlots = (limitedCount: number, isPro: boolean): number | null =>
  isPro ? null : Math.max(0, FREE_CARD_LIMIT - limitedCount);

/** True when a free user holds more cards than the free plan allows (e.g. after a downgrade or a restore). */
export const isOverFreeLimit = (limitedCount: number, isPro: boolean): boolean =>
  !isPro && limitedCount > FREE_CARD_LIMIT;

/**
 * Whether a design can be *selected*. A card keeps whatever design it already has, so the
 * card's current design always stays selectable even without Pro.
 */
export const canUseDesign = (design: CardDesign, isPro: boolean, currentDesign?: CardDesign | null): boolean => {
  if (isPro || design === currentDesign) return true;
  return CARD_DESIGNS.find((d) => d.id === design)?.tier === 'free';
};

/**
 * Whether a palette option (color, icon…) can be *selected*. Options in `freeOptions` are always
 * available; anything else needs Pro — except the value the item already has, which stays selectable.
 */
export const canUseOption = <T>(option: T, freeOptions: readonly T[], isPro: boolean, current?: T | null): boolean => {
  if (isPro || freeOptions.includes(option)) return true;
  return current !== undefined && current !== null && option === current;
};
