import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet } from 'react-native';

import { haptics } from '@/services/hapticsService';
import { useTheme } from '@/theme/ThemeProvider';
import { isLightColor, readableOn } from '@/utils/color';
import { PressableScale } from './PressableScale';

interface ColorPickerProps {
  colors: readonly string[];
  value: string;
  onChange: (color: string) => void;
  size?: number;
}

export const ColorPicker = ({ colors, value, onChange, size = 40 }: ColorPickerProps) => {
  const theme = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {colors.map((c) => {
        const selected = c.toLowerCase() === value.toLowerCase();
        return (
          <PressableScale
            key={c}
            scaleTo={0.88}
            onPress={() => {
              haptics.selection();
              onChange(c);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Color ${c}`}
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
          </PressableScale>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 2, paddingRight: 4 },
  swatch: { alignItems: 'center', justifyContent: 'center' },
});
