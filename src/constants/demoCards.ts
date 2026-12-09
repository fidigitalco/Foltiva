import type { Card } from '@/types';
import { withGs1CheckDigit } from '@/utils/checksum';

/**
 * Demonstration entries shown on first launch so the wallet looks complete.
 * They are clearly flagged `isDemo`, use generic monogram artwork (no merchant logos),
 * and encode sample numbers from the GS1 "restricted circulation" 2xx range so they
 * can never collide with a real retail product. Users can remove them in Settings.
 */
export const buildDemoCards = (now: number): Card[] => {
  const base = {
    imageUri: null,
    logoUri: null,
    notes: null,
    isDemo: true,
    lastUsedAt: null,
    design: 'classic',
    icon: null,
    balance: null,
    balanceUnit: null,
  } as const;
  const minutes = (n: number) => now - n * 60_000;
  return [
    {
      ...base,
      id: 'demo_bravo',
      name: 'Bravo',
      barcodeValue: withGs1CheckDigit('290001048213'),
      barcodeFormat: 'ean13',
      categoryId: 'cat_supermarket',
      color: '#DC2626',
      description: 'Bonus card',
      isFavorite: true,
      createdAt: minutes(60 * 24 * 9),
      updatedAt: minutes(60 * 24 * 9),
    },
    {
      ...base,
      id: 'demo_araz',
      name: 'Araz',
      barcodeValue: withGs1CheckDigit('291004417620'),
      barcodeFormat: 'ean13',
      categoryId: 'cat_supermarket',
      color: '#0F766E',
      description: 'Loyalty card',
      isFavorite: false,
      createdAt: minutes(60 * 24 * 7),
      updatedAt: minutes(60 * 24 * 7),
    },
    {
      ...base,
      id: 'demo_oba',
      name: 'OBA',
      barcodeValue: 'OBA-2207-5531',
      barcodeFormat: 'code128',
      categoryId: 'cat_supermarket',
      color: '#CA8A04',
      description: null,
      isFavorite: false,
      createdAt: minutes(60 * 24 * 5),
      updatedAt: minutes(60 * 24 * 5),
    },
    {
      ...base,
      id: 'demo_bazarstore',
      name: 'Bazarstore',
      barcodeValue: withGs1CheckDigit('2045129'),
      barcodeFormat: 'ean8',
      categoryId: 'cat_shopping',
      color: '#2563EB',
      description: null,
      isFavorite: false,
      createdAt: minutes(60 * 24 * 3),
      updatedAt: minutes(60 * 24 * 3),
    },
    {
      ...base,
      id: 'demo_coffee',
      name: 'Coffee Club',
      barcodeValue: 'FOLTIVA-DEMO:COFFEE-CLUB:0042',
      barcodeFormat: 'qr',
      categoryId: 'cat_food',
      color: '#78350F',
      description: '9 of 10 stamps',
      isFavorite: true,
      createdAt: minutes(60 * 26),
      updatedAt: minutes(60 * 26),
    },
    {
      ...base,
      id: 'demo_fitness',
      name: 'Fitness Club',
      barcodeValue: 'FC0098223',
      barcodeFormat: 'code39',
      categoryId: 'cat_fitness',
      color: '#1F2937',
      description: 'Membership',
      isFavorite: false,
      createdAt: minutes(90),
      updatedAt: minutes(90),
    },
  ];
};
