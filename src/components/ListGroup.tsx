import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

export const ListGroup = ({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) => {
  const { colors, radius } = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title ? (
        <AppText variant="micro" color="textTertiary" style={styles.groupTitle}>
          {title.toUpperCase()}
        </AppText>
      ) : null}
      <View
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
      >
        {items.map((child, i) => (
          <Fragment key={i}>
            {child}
            {i < items.length - 1 ? <View style={[styles.sep, { backgroundColor: colors.border }]} /> : null}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <AppText variant="caption" color="textTertiary" style={styles.footer}>
          {footer}
        </AppText>
      ) : null}
    </View>
  );
};

interface ListRowProps {
  icon?: LucideIcon;
  iconColor?: string;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  destructive?: boolean;
  chevron?: boolean;
  /** Rendered beside (not inside) the pressable row, e.g. a secondary action button. */
  accessory?: ReactNode;
}

export const ListRow = ({
  icon: Icon,
  iconColor,
  title,
  subtitle,
  value,
  onPress,
  trailing,
  destructive,
  chevron = true,
  accessory,
}: ListRowProps) => {
  const { colors } = useTheme();
  const tint = destructive ? colors.danger : (iconColor ?? colors.accent);
  const row = (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [styles.row, pressed && onPress ? { backgroundColor: colors.surfacePressed } : null]}
    >
      {Icon ? (
        <View style={[styles.icon, { backgroundColor: destructive ? colors.dangerSoft : `${tint}1F` }]}>
          <Icon size={17} color={tint} strokeWidth={2.1} />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="body" color={destructive ? 'danger' : 'text'} numberOfLines={1}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textTertiary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="callout" color="textTertiary" numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {trailing}
      {onPress && chevron && !trailing ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
    </Pressable>
  );
  if (!accessory) return row;
  return (
    <View style={styles.accessoryRow}>
      <View style={{ flex: 1 }}>{row}</View>
      <View style={styles.accessory}>{accessory}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  group: { gap: 8 },
  groupTitle: { marginLeft: 16 },
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 60 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 56,
    paddingVertical: 10,
  },
  icon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 1 },
  footer: { marginHorizontal: 16 },
  accessoryRow: { flexDirection: 'row', alignItems: 'center' },
  accessory: { paddingRight: 14 },
});
