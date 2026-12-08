import { useRouter } from 'expo-router';
import { ChevronLeft, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/hooks/useT';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

interface ScreenHeaderProps {
  title?: string;
  /** 'back' shows a chevron, 'close' an X (for modals). */
  leading?: 'back' | 'close' | 'none';
  onLeadingPress?: () => void;
  trailing?: ReactNode;
}

/** Compact navigation bar used on stack screens. */
export const ScreenHeader = ({ title, leading = 'back', onLeadingPress, trailing }: ScreenHeaderProps) => {
  const router = useRouter();
  const t = useT();
  const { spacing } = useTheme();
  const handle = onLeadingPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={[styles.bar, { paddingHorizontal: spacing.lg }]}>
      <View style={styles.side}>
        {leading === 'none' ? null : (
          <IconButton
            icon={leading === 'close' ? X : ChevronLeft}
            onPress={handle}
            label={leading === 'close' ? t('common.close') : 'Back'}
          />
        )}
      </View>
      <AppText variant="subheading" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title ?? ''}
      </AppText>
      <View style={[styles.side, styles.trailing]}>{trailing}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center' },
  side: { minWidth: 88, flexDirection: 'row', alignItems: 'center' },
  trailing: { justifyContent: 'flex-end', gap: 8 },
  title: { flex: 1, textAlign: 'center' },
});
