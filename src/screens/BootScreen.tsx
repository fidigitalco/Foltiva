import { WalletCards } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useT } from '@/hooks/useT';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';

/** Shown while the local database opens (typically a few ms) or if it fails. */
export const BootScreen = () => {
  const { colors } = useTheme();
  const status = useWalletStore((s) => s.status);
  const error = useWalletStore((s) => s.error);
  const init = useWalletStore((s) => s.init);
  const t = useT();

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <View style={[styles.logo, { backgroundColor: colors.accentSoft }]}>
        <WalletCards size={34} color={colors.accent} />
      </View>
      {status === 'error' ? (
        <View style={styles.error}>
          <AppText variant="heading" align="center">
            {t('error.dbTitle')}
          </AppText>
          <AppText variant="callout" color="textSecondary" align="center">
            {t('error.dbBody')}
            {error ? `\n${error}` : ''}
          </AppText>
          <Button label={t('common.retry')} onPress={init} style={styles.retry} />
        </View>
      ) : (
        <ActivityIndicator color={colors.accent} accessibilityLabel={t('loading')} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24, padding: 32 },
  logo: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  error: { gap: 10, alignSelf: 'stretch', alignItems: 'center' },
  retry: { alignSelf: 'stretch', marginTop: 12 },
});
