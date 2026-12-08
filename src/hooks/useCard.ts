import { useWalletStore } from '@/store/walletStore';

export const useCard = (id: string | undefined) =>
  useWalletStore((s) => (id ? s.cards.find((c) => c.id === id) : undefined));
