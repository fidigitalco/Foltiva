import { create } from 'zustand';

import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { buildDemoCards } from '@/constants/demoCards';
import { compactDatabase } from '@/database/client';
import { balanceRepository } from '@/database/balanceRepository';
import { cardRepository } from '@/database/cardRepository';
import { categoryRepository } from '@/database/categoryRepository';
import { settingsRepository } from '@/database/settingsRepository';
import { canAddCard, countLimitedCards } from '@/entitlements/plans';
import { clearTemporaryBackups } from '@/services/backupService';
import { deleteAllImages, deleteImage, persistImage } from '@/services/imageService';
import type { BalanceEntry, Card, CardDraft, Category } from '@/types';
import { findCardWithCode } from '@/utils/duplicates';
import { createId } from '@/utils/id';
import { useEntitlementStore } from './entitlementStore';
import { useFeedbackStore } from './feedbackStore';
import { useReceiptStore } from './receiptStore';
import { useShoppingStore } from './shoppingStore';
import { useSettingsStore } from './settingsStore';

/** Thrown when a free user tries to create a card beyond the free limit. */
export class CardLimitError extends Error {
  constructor() {
    super('card-limit');
  }
}

/** Thrown when a card with the same code already exists; carries that card. */
export class DuplicateCardError extends Error {
  constructor(public readonly existing: Card) {
    super('duplicate-card');
  }
}

/** Thrown when a Pro-only action (e.g. updating a balance) is attempted without Pro. */
export class ProRequiredError extends Error {
  constructor() {
    super('pro-required');
  }
}

const recordBalance = async (cardId: string, amount: number, at: number): Promise<BalanceEntry> => {
  const entry: BalanceEntry = { id: createId('bal'), cardId, amount, recordedAt: at };
  await balanceRepository.insert(entry);
  return entry;
};

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface WalletState {
  status: Status;
  error: string | null;
  cards: Card[];
  categories: Category[];
  /** Pro balance history for every card, newest first. */
  balanceHistory: BalanceEntry[];

  init: () => Promise<void>;
  addCard: (draft: CardDraft) => Promise<Card>;
  updateCard: (id: string, draft: CardDraft) => Promise<Card>;
  deleteCard: (id: string) => Promise<Card | undefined>;
  restoreCard: (card: Card) => Promise<void>;
  toggleFavorite: (id: string) => Promise<boolean>;
  markUsed: (id: string) => void;
  removeDemoCards: () => Promise<void>;
  /** Records a new balance for a card (Pro): updates the card and appends to its history. */
  updateBalance: (cardId: string, amount: number) => Promise<void>;
  deleteBalanceEntry: (entryId: string) => Promise<void>;
  importBackup: (cards: Card[], categories: Category[], history?: BalanceEntry[]) => Promise<number>;
  /** Permanently deletes every card, photo, custom category and preference on this device. */
  eraseAllData: () => Promise<void>;

  saveCategory: (input: Pick<Category, 'name' | 'icon' | 'color'> & { id?: string }) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;
}

const resolveImage = async (uri: string | null): Promise<string | null> => (uri ? persistImage(uri) : null);

const isPro = () => useEntitlementStore.getState().isPro;

const sanitize = (draft: CardDraft): CardDraft => ({
  ...draft,
  name: draft.name.trim(),
  balance: draft.balance !== null && Number.isFinite(draft.balance) ? draft.balance : null,
  balanceUnit: draft.balanceUnit?.trim().slice(0, 16) || null,
  description: draft.description?.trim() || null,
  notes: draft.notes?.trim() || null,
  // A value without a format is a "number only" card (no barcode, the number is shown at the till).
  barcodeValue: draft.barcodeValue?.trim() || null,
  barcodeFormat: draft.barcodeValue?.trim() ? draft.barcodeFormat : null,
});

export const useWalletStore = create<WalletState>((set, get) => ({
  status: 'idle',
  error: null,
  cards: [],
  categories: [],
  balanceHistory: [],

  init: async () => {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading', error: null });
    try {
      clearTemporaryBackups();
      const settings = await settingsRepository.getAll();
      useSettingsStore.getState().hydrate(settings);
      useFeedbackStore.getState().hydrate(settings);
      await useEntitlementStore.getState().init();
      if (settings.demoSeeded !== 'true') {
        await cardRepository.upsertMany(buildDemoCards(Date.now()));
        await settingsRepository.set('demoSeeded', 'true');
      }
      const [cards, categories, balanceHistory] = await Promise.all([
        cardRepository.getAll(),
        categoryRepository.getAll(),
        balanceRepository.getAll(),
        useReceiptStore.getState().load(),
        useShoppingStore.getState().load(),
      ]);
      set({ cards, categories, balanceHistory, status: 'ready' });
    } catch (error) {
      set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  },

  addCard: async (input) => {
    // Gate only *new* cards; existing cards are never limited (see entitlements/plans.ts).
    if (!canAddCard(countLimitedCards(get().cards), useEntitlementStore.getState().isPro)) throw new CardLimitError();
    const pro = isPro();
    const sanitized = sanitize(input);
    const duplicateId = findCardWithCode(get().cards, sanitized.barcodeValue);
    const duplicate = duplicateId ? get().cards.find((c) => c.id === duplicateId) : undefined;
    if (duplicate) throw new DuplicateCardError(duplicate);
    // Card icons and balances are Pro; the UI locks them, this keeps the rule in one place too.
    const draft = pro ? sanitized : { ...sanitized, icon: null, balance: null, balanceUnit: null };
    const now = Date.now();
    const card: Card = {
      ...draft,
      id: createId('card'),
      isDemo: false,
      imageUri: await resolveImage(draft.imageUri),
      logoUri: await resolveImage(draft.logoUri),
      createdAt: now,
      updatedAt: now,
      lastUsedAt: null,
    };
    await cardRepository.upsert(card);
    const entry = card.balance !== null ? await recordBalance(card.id, card.balance, now) : null;
    set((s) => ({
      cards: [card, ...s.cards],
      balanceHistory: entry ? [entry, ...s.balanceHistory] : s.balanceHistory,
    }));
    return card;
  },

  updateCard: async (id, input) => {
    const existing = get().cards.find((c) => c.id === id);
    if (!existing) throw new Error('Card not found');
    const sanitized = sanitize(input);
    const duplicateId = findCardWithCode(get().cards, sanitized.barcodeValue, id);
    const duplicate = duplicateId ? get().cards.find((c) => c.id === duplicateId) : undefined;
    if (duplicate) throw new DuplicateCardError(duplicate);
    // Without Pro, existing icons and balances are kept as they are (never removed, never changed).
    const draft = isPro()
      ? sanitized
      : { ...sanitized, icon: existing.icon, balance: existing.balance, balanceUnit: existing.balanceUnit };
    const imageUri = await resolveImage(draft.imageUri);
    const logoUri = await resolveImage(draft.logoUri);
    const card: Card = {
      ...existing,
      ...draft,
      imageUri,
      logoUri,
      isDemo: existing.isDemo,
      updatedAt: Date.now(),
    };
    await cardRepository.upsert(card);
    if (existing.imageUri && existing.imageUri !== imageUri) deleteImage(existing.imageUri);
    if (existing.logoUri && existing.logoUri !== logoUri) deleteImage(existing.logoUri);
    const entry =
      card.balance !== null && card.balance !== existing.balance
        ? await recordBalance(card.id, card.balance, card.updatedAt)
        : null;
    set((s) => ({
      cards: s.cards.map((c) => (c.id === id ? card : c)),
      balanceHistory: entry ? [entry, ...s.balanceHistory] : s.balanceHistory,
    }));
    return card;
  },

  deleteCard: async (id) => {
    const existing = get().cards.find((c) => c.id === id);
    if (!existing) return undefined;
    await cardRepository.remove(id);
    // Image files are kept so "Undo" can restore the card; purgeCardImages() removes them later.
    set((s) => ({ cards: s.cards.filter((c) => c.id !== id) }));
    return existing;
  },

  restoreCard: async (card) => {
    await cardRepository.upsert(card);
    set((s) => ({ cards: [card, ...s.cards.filter((c) => c.id !== card.id)] }));
  },

  toggleFavorite: async (id) => {
    const card = get().cards.find((c) => c.id === id);
    if (!card) return false;
    const next = !card.isFavorite;
    const updatedAt = Date.now();
    set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, isFavorite: next, updatedAt } : c)) }));
    try {
      await cardRepository.setFavorite(id, next, updatedAt);
    } catch (error) {
      set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, isFavorite: !next } : c)) }));
      throw error;
    }
    return next;
  },

  markUsed: (id) => {
    const at = Date.now();
    set((s) => ({ cards: s.cards.map((c) => (c.id === id ? { ...c, lastUsedAt: at } : c)) }));
    cardRepository.markUsed(id, at).catch(() => undefined);
    // Remembered per day so the shopping history can tell when a card wasn't shown at the till.
    useReceiptStore.getState().logCardUse(id, at);
  },

  removeDemoCards: async () => {
    await cardRepository.removeDemo();
    set((s) => ({ cards: s.cards.filter((c) => !c.isDemo) }));
  },

  updateBalance: async (cardId, amount) => {
    if (!isPro()) throw new ProRequiredError();
    const existing = get().cards.find((c) => c.id === cardId);
    if (!existing || !Number.isFinite(amount)) return;
    const now = Date.now();
    const card: Card = { ...existing, balance: amount, updatedAt: now };
    await cardRepository.upsert(card);
    const entry = await recordBalance(cardId, amount, now);
    set((s) => ({
      cards: s.cards.map((c) => (c.id === cardId ? card : c)),
      balanceHistory: [entry, ...s.balanceHistory],
    }));
  },

  deleteBalanceEntry: async (entryId) => {
    await balanceRepository.remove(entryId);
    set((s) => ({ balanceHistory: s.balanceHistory.filter((e) => e.id !== entryId) }));
  },

  importBackup: async (cards, categories, history = []) => {
    for (const category of categories) {
      await categoryRepository.upsert(category);
    }
    const allCategories = await categoryRepository.getAll();
    const known = new Set(allCategories.map((c) => c.id));
    const fixed = cards.map((c) => (known.has(c.categoryId) ? c : { ...c, categoryId: OTHER_CATEGORY_ID }));
    await cardRepository.upsertMany(fixed);
    const ids = new Set(fixed.map((c) => c.id));
    await balanceRepository.insertMany(history.filter((e) => ids.has(e.cardId)));
    const [all, balanceHistory] = await Promise.all([cardRepository.getAll(), balanceRepository.getAll()]);
    set({ cards: all, categories: allCategories, balanceHistory });
    return fixed.length;
  },

  eraseAllData: async () => {
    await cardRepository.removeAll();
    await balanceRepository.removeAll();
    await useReceiptStore.getState().eraseAll();
    await useShoppingStore.getState().eraseAll();
    await categoryRepository.removeCustom();
    await settingsRepository.clear();
    // Keep the wallet empty afterwards instead of re-adding demo cards.
    await settingsRepository.set('demoSeeded', 'true');
    await useEntitlementStore.getState().reset();
    deleteAllImages();
    clearTemporaryBackups();
    await compactDatabase().catch(() => undefined);
    useSettingsStore.getState().hydrate({ demoSeeded: 'true' });
    useFeedbackStore.getState().hydrate({});
    const categories = await categoryRepository.getAll();
    set({ cards: [], categories, balanceHistory: [] });
  },

  saveCategory: async (input) => {
    const existing = input.id ? get().categories.find((c) => c.id === input.id) : undefined;
    const category: Category = existing
      ? { ...existing, name: input.name.trim(), icon: input.icon, color: input.color }
      : {
          id: createId('cat'),
          key: null,
          name: input.name.trim(),
          icon: input.icon,
          color: input.color,
          isCustom: true,
          sortOrder: 100 + get().categories.filter((c) => c.isCustom).length,
          createdAt: Date.now(),
        };
    await categoryRepository.upsert(category);
    set((s) => ({
      categories: existing
        ? s.categories.map((c) => (c.id === category.id ? category : c))
        : [...s.categories, category],
    }));
    return category;
  },

  deleteCategory: async (id) => {
    const category = get().categories.find((c) => c.id === id);
    if (!category?.isCustom) return;
    await cardRepository.reassignCategory(id, OTHER_CATEGORY_ID);
    await categoryRepository.remove(id);
    set((s) => ({
      categories: s.categories.filter((c) => c.id !== id),
      cards: s.cards.map((c) => (c.categoryId === id ? { ...c, categoryId: OTHER_CATEGORY_ID } : c)),
    }));
  },
}));

/** Removes image files and balance history of a deleted card (called once an undo window has passed). */
export const purgeCardImages = (card: Card) => {
  const stillUsed = useWalletStore.getState().cards.some((c) => c.id === card.id);
  if (stillUsed) return;
  deleteImage(card.imageUri);
  deleteImage(card.logoUri);
  balanceRepository.removeForCard(card.id).catch(() => undefined);
  useWalletStore.setState((s) => ({ balanceHistory: s.balanceHistory.filter((e) => e.cardId !== card.id) }));
};
