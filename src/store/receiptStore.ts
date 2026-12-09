import { create } from 'zustand';

import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { receiptRepository } from '@/database/receiptRepository';
import { deleteImage } from '@/services/imageService';
import type { Receipt, ReceiptField, ReceiptItem } from '@/types';
import { createId } from '@/utils/id';
import { productKey, sameReceipt, type ParsedReceipt, type ReceiptIdentity } from '@/utils/receipt';

/** Thrown when a receipt with the same e-kassa fiscal id is already saved; carries that receipt. */
export class DuplicateReceiptError extends Error {
  constructor(public readonly existing: Receipt) {
    super('duplicate-receipt');
  }
}

export interface ScannedReceiptInput {
  parsed: ParsedReceipt;
  /** Raw OCR lines and codes, stored as read. */
  ocr: unknown;
  imageUri: string | null;
  merchant: string | null;
  cardId: string | null;
  categoryId: string;
  currency: string;
}

export interface ManualSpendInput {
  amount: number;
  merchant: string | null;
  cardId: string | null;
  categoryId: string;
  purchasedAt: number;
  currency: string;
  note?: string | null;
  source?: 'manual' | 'afterUse';
}

export type ItemPatch = Partial<Pick<ReceiptItem, 'name' | 'quantity' | 'unitPrice' | 'total' | 'unit'>> & {
  /** Set when the user merges products ("this is the same milk"). */
  productKey?: string;
};

interface ReceiptState {
  receipts: Receipt[];
  /** Items of every receipt, by receipt id, in printed order. */
  items: Record<string, ReceiptItem[]>;
  cardUses: { cardId: string; usedAt: number }[];
  loaded: boolean;

  load: () => Promise<void>;
  /** A saved receipt that is the same printed receipt as this reading. */
  findDuplicate: (parsed: ParsedReceipt) => Receipt | undefined;
  addScanned: (input: ScannedReceiptInput) => Promise<Receipt>;
  addManual: (input: ManualSpendInput) => Promise<Receipt>;
  /** Corrects receipt fields; corrected fields are remembered. */
  updateReceipt: (id: string, patch: Partial<Pick<Receipt, ReceiptField | 'note' | 'currency'>>) => Promise<void>;
  updateItem: (receiptId: string, itemId: string, patch: ItemPatch) => Promise<void>;
  addItem: (receiptId: string, item: Pick<ReceiptItem, 'name' | 'total'> & Partial<ReceiptItem>) => Promise<void>;
  removeItem: (receiptId: string, itemId: string) => Promise<void>;
  /** The user checked the receipt: only now are its values shown as confirmed. */
  confirm: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  logCardUse: (cardId: string, at: number) => void;
  eraseAll: () => Promise<void>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A saved receipt as it is now (with the user's corrections), plus what only the first reading kept. */
const identityOf = (r: Receipt): ReceiptIdentity => {
  let first: Partial<ParsedReceipt> = {};
  try {
    first = r.parsedJson ? (JSON.parse(r.parsedJson) as Partial<ParsedReceipt>) : {};
  } catch {
    // An unreadable first reading only means fewer clues.
  }
  return {
    fiscalId: r.fiscalId ?? first.fiscalId ?? null,
    taxId: r.taxId ?? first.taxId ?? null,
    receiptNo: first.receiptNo ?? null,
    purchasedAt: r.purchasedAt,
    total: r.total,
  };
};

export const useReceiptStore = create<ReceiptState>((set, get) => {
  const persist = async (receipt: Receipt, items: ReceiptItem[]) => {
    await receiptRepository.save(receipt, items);
    set((s) => {
      const exists = s.receipts.some((r) => r.id === receipt.id);
      const receipts = exists ? s.receipts.map((r) => (r.id === receipt.id ? receipt : r)) : [receipt, ...s.receipts];
      receipts.sort((a, b) => b.purchasedAt - a.purchasedAt);
      return { receipts, items: { ...s.items, [receipt.id]: items } };
    });
  };

  const current = (id: string) => {
    const receipt = get().receipts.find((r) => r.id === id);
    if (!receipt) throw new Error('Receipt not found');
    return { receipt, items: get().items[id] ?? [] };
  };

  return {
    receipts: [],
    items: {},
    cardUses: [],
    loaded: false,

    load: async () => {
      const [{ receipts, items }, cardUses] = await Promise.all([
        receiptRepository.getAll(),
        receiptRepository.getCardUses(),
      ]);
      const byReceipt: Record<string, ReceiptItem[]> = {};
      for (const item of items) (byReceipt[item.receiptId] ??= []).push(item);
      set({ receipts, items: byReceipt, cardUses, loaded: true });
    },

    findDuplicate: (parsed) => get().receipts.find((r) => r.source === 'receipt' && sameReceipt(identityOf(r), parsed)),

    addScanned: async ({ parsed, ocr, imageUri, merchant, cardId, categoryId, currency }) => {
      const existing = get().findDuplicate(parsed);
      if (existing) throw new DuplicateReceiptError(existing);
      const now = Date.now();
      const receipt: Receipt = {
        id: createId('rcp'),
        source: 'receipt',
        status: 'needsReview',
        merchant,
        cardId,
        categoryId,
        total: parsed.total,
        currency,
        purchasedAt: parsed.purchasedAt ?? now,
        fiscalId: parsed.fiscalId,
        taxId: parsed.taxId,
        imageUri,
        ocrJson: JSON.stringify(ocr),
        parsedJson: JSON.stringify(parsed),
        editedFields: [],
        note: null,
        createdAt: now,
        updatedAt: now,
      };
      const items: ReceiptItem[] = parsed.items.map((it, position) => ({
        id: createId('itm'),
        receiptId: receipt.id,
        position,
        rawText: it.rawText,
        name: it.name,
        productKey: productKey(it.name),
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        total: it.total,
        edited: false,
      }));
      await persist(receipt, items);
      return receipt;
    },

    addManual: async ({ amount, merchant, cardId, categoryId, purchasedAt, currency, note, source }) => {
      const now = Date.now();
      const receipt: Receipt = {
        id: createId('rcp'),
        source: source ?? 'manual',
        // Typed by the user, so it is already what they meant.
        status: 'confirmed',
        merchant: merchant?.trim() || null,
        cardId,
        categoryId: categoryId || OTHER_CATEGORY_ID,
        total: round2(amount),
        currency,
        purchasedAt,
        fiscalId: null,
        taxId: null,
        imageUri: null,
        ocrJson: null,
        parsedJson: null,
        editedFields: [],
        note: note?.trim() || null,
        createdAt: now,
        updatedAt: now,
      };
      await persist(receipt, []);
      return receipt;
    },

    updateReceipt: async (id, patch) => {
      const { receipt, items } = current(id);
      const edited = new Set(receipt.editedFields);
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        if (key !== 'note' && key !== 'currency' && patch[key] !== receipt[key]) edited.add(key);
      }
      await persist({ ...receipt, ...patch, editedFields: [...edited], updatedAt: Date.now() }, items);
    },

    updateItem: async (receiptId, itemId, patch) => {
      const { receipt, items } = current(receiptId);
      const next = items.map((it) => {
        if (it.id !== itemId) return it;
        const merged = { ...it, ...patch, edited: true };
        if (patch.name !== undefined && patch.productKey === undefined) merged.productKey = productKey(patch.name);
        // Keep quantity × unit price = total when one of them changes.
        if ((patch.quantity !== undefined || patch.unitPrice !== undefined) && patch.total === undefined) {
          if (merged.unitPrice !== null) merged.total = round2(merged.quantity * merged.unitPrice);
        }
        return merged;
      });
      await persist({ ...receipt, updatedAt: Date.now() }, next);
    },

    addItem: async (receiptId, item) => {
      const { receipt, items } = current(receiptId);
      const name = item.name.trim();
      const next: ReceiptItem[] = [
        ...items,
        {
          id: createId('itm'),
          receiptId,
          position: items.length,
          rawText: null,
          name,
          productKey: productKey(name),
          quantity: item.quantity ?? 1,
          unit: item.unit ?? null,
          unitPrice: item.unitPrice ?? null,
          total: round2(item.total),
          edited: true,
        },
      ];
      await persist({ ...receipt, updatedAt: Date.now() }, next);
    },

    removeItem: async (receiptId, itemId) => {
      const { receipt, items } = current(receiptId);
      const next = items.filter((it) => it.id !== itemId).map((it, position) => ({ ...it, position }));
      await persist({ ...receipt, updatedAt: Date.now() }, next);
    },

    confirm: async (id) => {
      const { receipt, items } = current(id);
      await persist({ ...receipt, status: 'confirmed', updatedAt: Date.now() }, items);
    },

    remove: async (id) => {
      const receipt = get().receipts.find((r) => r.id === id);
      await receiptRepository.remove(id);
      if (receipt?.imageUri) deleteImage(receipt.imageUri);
      set((s) => {
        const items = { ...s.items };
        delete items[id];
        return { receipts: s.receipts.filter((r) => r.id !== id), items };
      });
    },

    logCardUse: (cardId, at) => {
      set((s) => ({ cardUses: [{ cardId, usedAt: at }, ...s.cardUses] }));
      receiptRepository.logCardUse(cardId, at).catch(() => undefined);
    },

    eraseAll: async () => {
      await receiptRepository.removeAll();
      set({ receipts: [], items: {}, cardUses: [] });
    },
  };
});
