import { useRouter } from 'expo-router';
import { memo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import type { Card } from '@/types';
import { CardVisual } from './CardVisual';
import { PressableScale } from './PressableScale';

interface CardTileProps {
  card: Card;
  style?: StyleProp<ViewStyle>;
}

export const CardTile = memo(({ card, style }: CardTileProps) => {
  const router = useRouter();
  const t = useT();
  const { byId, label } = useCategories();
  const category = byId[card.categoryId];
  return (
    <PressableScale
      style={style}
      onPress={() => {
        haptics.light();
        router.push({ pathname: '/card/[id]', params: { id: card.id } });
      }}
      accessibilityLabel={`${card.name}, ${label(category)}${card.isFavorite ? `, ${t('card.favorite')}` : ''}`}
      accessibilityHint={t('card.details')}
    >
      <CardVisual card={card} category={category} categoryName={label(category)} demoLabel={t('common.demo')} />
    </PressableScale>
  );
});
CardTile.displayName = 'CardTile';
