import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { Button } from './Button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export const EmptyState = ({ icon: Icon, title, body, actionLabel, onAction, compact }: EmptyStateProps) => {
  const { colors, radius } = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={[styles.wrap, compact && styles.compact]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft, borderRadius: radius.xl }]}>
        <Icon size={compact ? 24 : 30} color={colors.accent} strokeWidth={1.8} />
      </View>
      <AppText variant={compact ? 'subheading' : 'heading'} align="center">
        {title}
      </AppText>
      {body ? (
        <AppText variant="callout" color="textSecondary" align="center" style={styles.body}>
          {body}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={styles.button} /> : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 10 },
  compact: { paddingVertical: 28 },
  iconWrap: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  body: { maxWidth: 300 },
  button: { marginTop: 12, alignSelf: 'stretch' },
});
