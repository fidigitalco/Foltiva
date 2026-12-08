import { create } from 'zustand';

import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { buildDemoCards } from '@/constants/demoCards';
import { cardRepository } from '@/database/cardRepository';
import { categoryRepository } from '@/database/categoryRepository';
import { settingsRepository } from '@/database/settingsRepository';
import { deleteImage, persistImage } from '@/services/imageService';
import type { Card, CardDraft, Category } from '@/types';
import { createId } from '@/utils/id';
import { useSettingsStore } from './settingsStore';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface WalletState {
  status: Status;
  error: string | null;
  cards: Card[];
  categories: Category[];

  init: () => Promise<void>;
  addCard: (draft: CardDraft) => Promise<Card>;
  updateCard: (id: string, draft: CardDraft) => Promise<Card>;
  deleteCard: (id: string) => Promise<Card | undefined>;
  restoreCard: (card: Card) => Promise<void>;
  toggleFavorite: (id: string) => Promise<boolean>;
  markUsed: (id: string) => void;
  removeDemoCards: () => Promise<void>;
  importBackup: (cards: Card[], categories: Category[]) => Promise<number>;

  saveCategory: (input: Pick<Category, 'name' | 'icon' | 'color'> & { id?: string }) => Promise<Category>;
  deleteCategory: (id: string) => Promise<void>;
}

const resolveImage = async (uri: string | null): Promise<string | null> => (uri ? persistImage(uri) : null);

const sanitize = (draft: CardDraft): CardDraft => ({
  ...draft,
  name: draft.name.trim(),
  description: draft.description?.trim() || null,
  notes: draft.notes?.trim() || null,
  barcodeValue: draft.barcodeFormat ? draft.barcodeValue : null,
  barcodeFormat: draft.barcodeValue ? draft.barcodeFormat : null,
});

export const useWalletStore = create<WalletState>((set, get) => ({
  status: 'idle',
  error: null,
  cards: [],
  categories: [],

  init: async () => {
    if (get().status === 'loading' || get().status === 'ready') return;
    set({ status: 'loading', error: null });
    try {
      const settings = await settingsRepository.getAll();
      useSettingsStore.getState().hydrate(settings);
      if (settings.demoSeeded !== 'true') {
        await cardRepository.upsertMany(buildDemoCards(Date.now()));
        await settingsRepository.set('demoSeeded', 'true');
      }
      const [cards, categories] = await Promise.all([cardRepository.getAll(), categoryRepository.getAll()]);
      set({ cards, categories, status: 'ready' });
    } catch (error) {
      set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
    }
  },

  addCard: async (input) => {
    const draft = sanitize(input);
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
    set((s) => ({ cards: [card, ...s.cards] }));
    return card;
  },

  updateCard: async (id, input) => {
    const existing = get().cards.find((c) => c.id === id);
    if (!existing) throw new Error('Card not found');
    const draft = sanitize(input);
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
    set((s) => ({ cards: s.cards.map((c) => (c.id === id ? card : c)) }));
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
  },

  removeDemoCards: async () => {
    await cardRepository.removeDemo();
    set((s) => ({ cards: s.cards.filter((c) => !c.isDemo) }));
  },

  importBackup: async (cards, categories) => {
    for (const category of categories) {
      await categoryRepository.upsert(category);
    }
    const allCategories = await categoryRepository.getAll();
    const known = new Set(allCategories.map((c) => c.id));
    const fixed = cards.map((c) => (known.has(c.categoryId) ? c : { ...c, categoryId: OTHER_CATEGORY_ID }));
    await cardRepository.upsertMany(fixed);
    const all = await cardRepository.getAll();
    set({ cards: all, categories: allCategories });
    return fixed.length;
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

/** Removes image files of a card permanently (called once an undo window has passed). */
export const purgeCardImages = (card: Card) => {
  const stillUsed = useWalletStore.getState().cards.some((c) => c.id === card.id);
  if (stillUsed) return;
  deleteImage(card.imageUri);
  deleteImage(card.logoUri);
};
