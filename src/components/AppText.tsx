import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors, Typography } from '@/theme/tokens';

export interface AppTextProps extends TextProps {
  variant?: keyof Typography;
  color?: keyof ThemeColors | (string & {});
  align?: 'left' | 'center' | 'right';
}

export const AppText = ({ variant = 'body', color = 'text', align, style, ...rest }: AppTextProps) => {
  const theme = useTheme();
  const resolved = color in theme.colors ? theme.colors[color as keyof ThemeColors] : color;
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[theme.typography[variant], { color: resolved }, align ? { textAlign: align } : null, style]}
    />
  );
};
