import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onPress: () => void };
}

interface ToastState {
  current: Toast | null;
  show: (message: string, tone?: ToastTone, action?: Toast['action']) => void;
  hide: (id?: number) => void;
}

let counter = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  current: null,
  show: (message, tone = 'success', action) => {
    counter += 1;
    set({ current: { id: counter, message, tone, action } });
  },
  hide: (id) => {
    const current = get().current;
    if (!current || (id !== undefined && current.id !== id)) return;
    set({ current: null });
  },
}));

export const toast = {
  success: (message: string, action?: Toast['action']) => useToastStore.getState().show(message, 'success', action),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
  info: (message: string) => useToastStore.getState().show(message, 'info'),
};
