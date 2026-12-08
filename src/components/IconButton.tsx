import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './PressableScale';

interface IconButtonProps {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  tone?: 'default' | 'accent' | 'danger' | 'plain' | 'onColor';
  size?: number;
  filled?: boolean;
  fillColor?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

export const IconButton = ({
  icon: Icon,
  onPress,
  label,
  tone = 'default',
  size = 40,
  filled,
  fillColor,
  style,
  disabled,
}: IconButtonProps) => {
  const { colors } = useTheme();
  const fg = {
    default: colors.text,
    accent: colors.accent,
    danger: colors.danger,
    plain: colors.textSecondary,
    onColor: '#FFFFFF',
  }[tone];
  const bg = {
    default: colors.surfaceElevated,
    accent: colors.accentSoft,
    danger: colors.dangerSoft,
    plain: 'transparent',
    onColor: 'rgba(0,0,0,0.28)',
  }[tone];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      hitSlop={8}
      scaleTo={0.9}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderColor: tone === 'default' ? colors.border : 'transparent',
        },
        style,
      ]}
    >
      <Icon
        size={Math.round(size * 0.47)}
        color={fg}
        strokeWidth={2.1}
        fill={filled ? (fillColor ?? fg) : 'transparent'}
      />
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
});
