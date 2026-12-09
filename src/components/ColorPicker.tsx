import { Check, Lock } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { isLightColor, readableOn } from '@/utils/color';
import { PressableScale } from './PressableScale';

interface ColorPickerProps {
  colors: readonly string[];
  value: string;
  onChange: (color: string) => void;
  size?: number;
  /** Colors that need Pro. Tapping one calls `onLocked` instead of selecting it. */
  isLocked?: (color: string) => boolean;
  onLocked?: () => void;
}

export const ColorPicker = ({ colors, value, onChange, size = 40, isLocked, onLocked }: ColorPickerProps) => {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {colors.map((c) => {
        const selected = c.toLowerCase() === value.toLowerCase();
        const locked = !selected && !!isLocked?.(c);
        return (
          <PressableScale
            key={c}
            scaleTo={0.88}
            onPress={() => {
              if (locked) {
                haptics.light();
                onLocked?.();
                return;
              }
              haptics.selection();
              onChange(c);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: locked }}
            accessibilityLabel={locked ? `Color ${c}, Pro` : `Color ${c}`}
            style={[
              styles.swatch,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: c,
                borderColor: selected ? theme.colors.text : isLightColor(c) ? theme.colors.borderStrong : 'transparent',
                borderWidth: selected ? 2.5 : StyleSheet.hairlineWidth,
              },
            ]}
          >
            {selected ? <Check size={size * 0.45} color={readableOn(c)} strokeWidth={3} /> : null}
            {locked ? (
              <View style={styles.lock}>
                <Lock size={9} color="#FFFFFF" strokeWidth={2.8} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 2, paddingRight: 4 },
  swatch: { alignItems: 'center', justifyContent: 'center' },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
