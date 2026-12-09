import { Check, Lock } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CARD_DESIGNS, canUseDesign } from '@/entitlements/plans';
import { useT } from '@/hooks/useT';
import type { TranslationKey } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { CardDesign } from '@/types';
import { shade } from '@/utils/color';
import { AppText } from './AppText';
import { CardDesignLayer } from './CardDesignLayer';
import { PressableScale } from './PressableScale';

interface DesignPickerProps {
  value: CardDesign;
  color: string;
  /** The design the card was saved with; it stays selectable even without Pro. */
  savedDesign?: CardDesign | null;
  onChange: (design: CardDesign) => void;
  /** Called when a locked Pro design is tapped (e.g. open the Pro screen). */
  onLocked: () => void;
}

const W = 96;

export const DesignPicker = ({ value, color, savedDesign, onChange, onLocked }: DesignPickerProps) => {
  const t = useT();
  const { colors, radius } = useTheme();
  const isPro = useEntitlementStore((s) => s.isPro);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {CARD_DESIGNS.map((d) => {
        const selected = d.id === value;
        const locked = !canUseDesign(d.id, isPro, savedDesign);
        const name = t(`design.${d.id}` as TranslationKey);
        return (
          <PressableScale
            key={d.id}
            scaleTo={0.94}
            onPress={() => {
              if (locked) {
                haptics.light();
                onLocked();
                return;
              }
              haptics.selection();
              onChange(d.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: locked }}
            accessibilityLabel={locked ? `${name}, ${t('pro.lockedDesign')}` : name}
            style={styles.item}
          >
            <View
              style={[
                styles.swatch,
                {
                  backgroundColor: color,
                  borderRadius: radius.md,
                  borderColor: selected ? colors.accent : colors.border,
                  borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
                },
              ]}
            >
              {d.id === 'classic' ? (
                <View style={[styles.sheen, { backgroundColor: shade(color, 0.12) }]} />
              ) : (
                <CardDesignLayer design={d.id} color={color} />
              )}
              {locked ? (
                <View style={styles.badge}>
                  <Lock size={11} color="#FFFFFF" strokeWidth={2.6} />
                </View>
              ) : selected ? (
                <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                  <Check size={11} color={colors.onAccent} strokeWidth={3} />
                </View>
              ) : null}
            </View>
            <View style={styles.labelRow}>
              <AppText variant="caption" color={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
                {name}
              </AppText>
              {d.tier === 'pro' ? (
                <View style={[styles.proTag, { backgroundColor: colors.accentSoft }]}>
                  <AppText variant="micro" color="accent">
                    PRO
                  </AppText>
                </View>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 12, paddingVertical: 2 },
  item: { width: W, gap: 6 },
  swatch: { width: W, height: W / 1.586, overflow: 'hidden' },
  sheen: { position: 'absolute', width: '120%', height: '120%', borderRadius: 999, right: '-70%', top: '-55%' },
  badge: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  proTag: { borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
});
