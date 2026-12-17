import { create } from 'zustand';

import { shoppingRepository } from '@/database/shoppingRepository';
import type { ShoppingItem, ShoppingList } from '@/types';
import { createId } from '@/utils/id';

interface ShoppingState {
  lists: ShoppingList[];
  /** Items by list id, in the order they were added. */
  items: Record<string, ShoppingItem[]>;
  loaded: boolean;

  load: () => Promise<void>;
  /** The open list (planning or shopping), created when there is none. */
  ensureCurrent: () => Promise<ShoppingList>;
  setStore: (listId: string, store: { cardId: string | null; merchant: string | null }) => Promise<void>;
  addItem: (listId: string, input: { name: string; productKey: string | null }) => Promise<void>;
  toggleItem: (itemId: string) => Promise<void>;
  setQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  /** In the store: remembers the expected prices so the comparison can show the plan later. */
  start: (listId: string, plannedPrices: Record<string, number | null>) => Promise<void>;
  /** Back to planning (the user tapped "start" by mistake). */
  pause: (listId: string) => Promise<void>;
  /** Closes the trip, optionally with its receipt; `carry` items move to a fresh list. */
  finish: (listId: string, receiptId: string | null, carry: string[]) => Promise<void>;
  removeList: (listId: string) => Promise<void>;
  eraseAll: () => Promise<void>;
}

export const isOpen = (l: ShoppingList) => l.status !== 'done';

/** The list being planned or shopped, if any. */
export const selectCurrent = (s: Pick<ShoppingState, 'lists'>): ShoppingList | undefined => s.lists.find(isOpen);

const findItem = (items: Record<string, ShoppingItem[]>, itemId: string) => {
  for (const list of Object.values(items)) {
    const found = list.find((i) => i.id === itemId);
    if (found) return found;
  }
  return undefined;
};

let creating: Promise<ShoppingList> | null = null;

export const useShoppingStore = create<ShoppingState>((set, get) => {
  const putList = async (list: ShoppingList) => {
    await shoppingRepository.saveList(list);
    set((s) => ({
      lists: [list, ...s.lists.filter((l) => l.id !== list.id)].sort((a, b) => b.createdAt - a.createdAt),
    }));
  };
  const putItem = async (item: ShoppingItem) => {
    await shoppingRepository.saveItem(item);
    set((s) => {
      const list = s.items[item.listId] ?? [];
      const next = list.some((i) => i.id === item.id)
        ? list.map((i) => (i.id === item.id ? item : i))
        : [...list, item];
      return { items: { ...s.items, [item.listId]: next } };
    });
  };
  const newList = (now: number): ShoppingList => ({
    id: createId('list'),
    cardId: null,
    merchant: null,
    status: 'planning',
    receiptId: null,
    createdAt: now,
    startedAt: null,
    completedAt: null,
  });

  return {
    lists: [],
    items: {},
    loaded: false,

    load: async () => {
      const { lists, items } = await shoppingRepository.getAll();
      const byList: Record<string, ShoppingItem[]> = {};
      for (const i of items) (byList[i.listId] ??= []).push(i);
      set({ lists, items: byList, loaded: true });
    },

    ensureCurrent: () => {
      const current = selectCurrent(get());
      if (current) return Promise.resolve(current);
      // One creation at a time, even when several screens ask at once.
      creating ??= (async () => {
        const list = newList(Date.now());
        await putList(list);
        return list;
      })().finally(() => {
        creating = null;
      });
      return creating;
    },

    setStore: async (listId, store) => {
      const list = get().lists.find((l) => l.id === listId);
      if (list) await putList({ ...list, cardId: store.cardId, merchant: store.merchant?.trim() || null });
    },

    addItem: async (listId, { name, productKey }) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const existing = get().items[listId] ?? [];
      // Adding the same thing again raises its quantity instead of a second line.
      const same = existing.find(
        (i) =>
          (productKey && i.productKey === productKey) || i.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase(),
      );
      if (same) {
        await putItem({ ...same, quantity: same.quantity + 1, checked: false });
        return;
      }
      await putItem({
        id: createId('item'),
        listId,
        position: existing.reduce((m, i) => Math.max(m, i.position + 1), 0),
        name: trimmed,
        productKey,
        quantity: 1,
        checked: false,
        plannedPrice: null,
      });
    },

    toggleItem: async (itemId) => {
      const item = findItem(get().items, itemId);
      if (item) await putItem({ ...item, checked: !item.checked });
    },

    setQuantity: async (itemId, quantity) => {
      const item = findItem(get().items, itemId);
      if (item) await putItem({ ...item, quantity: Math.max(1, Math.min(99, Math.round(quantity))) });
    },

    removeItem: async (itemId) => {
      const item = findItem(get().items, itemId);
      if (!item) return;
      await shoppingRepository.removeItem(itemId);
      set((s) => ({
        items: { ...s.items, [item.listId]: (s.items[item.listId] ?? []).filter((i) => i.id !== itemId) },
      }));
    },

    start: async (listId, plannedPrices) => {
      const list = get().lists.find((l) => l.id === listId);
      if (!list) return;
      for (const item of get().items[listId] ?? []) {
        await putItem({ ...item, plannedPrice: plannedPrices[item.id] ?? null });
      }
      await putList({ ...list, status: 'shopping', startedAt: Date.now() });
    },

    pause: async (listId) => {
      const list = get().lists.find((l) => l.id === listId);
      if (list) await putList({ ...list, status: 'planning', startedAt: null });
    },

    finish: async (listId, receiptId, carry) => {
      const list = get().lists.find((l) => l.id === listId);
      if (!list) return;
      const now = Date.now();
      const leftover = (get().items[listId] ?? []).filter((i) => carry.includes(i.id));
      // The next list exists before this one closes, so there is never a moment without an open
      // list (the screen would otherwise create an empty one alongside).
      if (leftover.length > 0) {
        // What wasn't bought waits on the next list, at the same store.
        const next = { ...newList(now + 1), cardId: list.cardId, merchant: list.merchant };
        for (const [index, item] of leftover.entries()) {
          await putItem({
            ...item,
            id: createId('item'),
            listId: next.id,
            position: index,
            checked: false,
            plannedPrice: null,
          });
        }
        await putList(next);
      }
      await putList({ ...list, status: 'done', receiptId, completedAt: now });
    },

    removeList: async (listId) => {
      await shoppingRepository.removeList(listId);
      set((s) => {
        const items = { ...s.items };
        delete items[listId];
        return { lists: s.lists.filter((l) => l.id !== listId), items };
      });
    },

    eraseAll: async () => {
      await shoppingRepository.removeAll();
      set({ lists: [], items: {} });
    },
  };
});
