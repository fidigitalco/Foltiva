import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import {
  Crown,
  Download,
  FolderCog,
  Info,
  MessageSquareHeart,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Vibrate,
  WalletCards,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Dropdown } from '@/components/Dropdown';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { SegmentedControl } from '@/components/SegmentedControl';
import { countLimitedCards, FREE_CARD_LIMIT } from '@/entitlements/plans';
import { useT } from '@/hooks/useT';
import { LANGUAGES } from '@/i18n';
import { BackupError, exportBackup, materializeImages, pickBackupFile } from '@/services/backupService';
import { openTelegramSupport, TELEGRAM_SUPPORT_URL } from '@/services/feedbackService';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { deviceCurrency, useSettingsStore } from '@/store/settingsStore';
import { CURRENCIES, symbolOf } from '@/utils/currency';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { APP_FULL_NAME } from '@/constants/brand';
import { confirm } from '@/utils/confirm';
import { useTheme } from '@/theme/ThemeProvider';
import type { Language, ThemePreference } from '@/types';

export const SettingsScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const theme = useSettingsStore((s) => s.theme);
  const language = useSettingsStore((s) => s.language);
  const hapticsOn = useSettingsStore((s) => s.haptics);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const currency = useSettingsStore((s) => s.currency);
  const setCurrency = useSettingsStore((s) => s.setCurrency);
  const setHaptics = useSettingsStore((s) => s.setHaptics);
  const cards = useWalletStore((s) => s.cards);
  const categories = useWalletStore((s) => s.categories);
  const importBackup = useWalletStore((s) => s.importBackup);
  const removeDemoCards = useWalletStore((s) => s.removeDemoCards);
  const eraseAllData = useWalletStore((s) => s.eraseAllData);
  const isPro = useEntitlementStore((s) => s.isPro);
  const [busy, setBusy] = useState<'export' | 'import' | 'erase' | null>(null);
  const used = countLimitedCards(cards);

  const demoCount = cards.filter((c) => c.isDemo).length;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const onExport = async () => {
    const ok = await confirm({
      title: t('backup.export.title'),
      message: t('backup.export.body'),
      confirmLabel: t('backup.export.confirm'),
      cancelLabel: t('common.cancel'),
    });
    if (!ok) return;
    setBusy('export');
    try {
      await exportBackup(cards, categories, useWalletStore.getState().balanceHistory);
      haptics.success();
    } catch (e) {
      haptics.error();
      toast.error(
        e instanceof BackupError && e.code === 'sharing' ? t('backup.sharingUnavailable') : t('backup.exportFailed'),
      );
    } finally {
      setBusy(null);
    }
  };

  const onImport = async () => {
    setBusy('import');
    try {
      const parsed = await pickBackupFile();
      if (!parsed) return;
      const ok = await confirm({
        title: t('backup.import.title'),
        message: t('backup.import.body', { n: parsed.cards.length }),
        confirmLabel: t('backup.import.confirm'),
        cancelLabel: t('common.cancel'),
      });
      if (!ok) return;
      const count = await importBackup(materializeImages(parsed), parsed.categories, parsed.balanceHistory);
      haptics.success();
      toast.success(t('backup.imported', { n: count }));
    } catch (e) {
      haptics.error();
      toast.error(
        e instanceof BackupError ? t(e.code === 'tooLarge' ? 'backup.tooLarge' : 'backup.invalid') : t('error.generic'),
      );
    } finally {
      setBusy(null);
    }
  };

  const onRemoveDemo = async () => {
    const ok = await confirm({
      title: t('settings.removeDemo'),
      message: t('settings.removeDemo.confirm', { n: demoCount }),
      confirmLabel: t('common.remove'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await removeDemoCards();
      haptics.success();
      toast.success(t('settings.removeDemo.done'));
    } catch {
      toast.error(t('error.generic'));
    }
  };

  const onErase = async () => {
    const ok = await confirm({
      title: t('settings.erase.confirmTitle'),
      message: t('settings.erase.confirm'),
      confirmLabel: t('settings.erase.button'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    setBusy('erase');
    try {
      await eraseAllData();
      haptics.success();
      toast.success(t('settings.erase.done'));
    } catch {
      haptics.error();
      toast.error(t('error.generic'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 8 }]}>
        <AppText variant="display" accessibilityRole="header">
          {t('settings.title')}
        </AppText>

        <ListGroup>
          <ListRow
            icon={Crown}
            title={t('settings.pro')}
            subtitle={isPro ? t('settings.pro.active') : t('settings.pro.free', { used, limit: FREE_CARD_LIMIT })}
            onPress={() => router.push('/pro')}
          />
          <ListRow
            icon={MessageSquareHeart}
            title={t('settings.feedback')}
            subtitle={t('settings.feedbackBody')}
            onPress={() => router.push('/settings/feedback')}
          />
          {TELEGRAM_SUPPORT_URL ? (
            <ListRow
              icon={Send}
              title={t('settings.telegramSupport')}
              onPress={() => openTelegramSupport().catch(() => toast.error(t('error.generic')))}
            />
          ) : null}
        </ListGroup>

        <View style={styles.block}>
          <AppText variant="micro" color="textTertiary" style={styles.label}>
            {t('settings.appearance').toUpperCase()}
          </AppText>
          <SegmentedControl<ThemePreference>
            accessibilityLabel={t('settings.appearance')}
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: t('settings.theme.system') },
              { value: 'light', label: t('settings.theme.light') },
              { value: 'dark', label: t('settings.theme.dark') },
            ]}
          />
        </View>

        <View style={styles.block}>
          <AppText variant="micro" color="textTertiary" style={styles.label}>
            {t('settings.language').toUpperCase()}
          </AppText>
          <Dropdown<Language>
            accessibilityLabel={t('settings.language')}
            value={language}
            onChange={setLanguage}
            options={LANGUAGES.map((l) => ({
              value: l.id,
              label: l.native,
              description: l.native === l.label ? undefined : l.label,
            }))}
          />
        </View>

        <View style={styles.block}>
          <AppText variant="micro" color="textTertiary" style={styles.label}>
            {t('settings.currency').toUpperCase()}
          </AppText>
          <Dropdown<string>
            accessibilityLabel={t('settings.currency')}
            value={currency ?? 'auto'}
            onChange={(value) => setCurrency(value === 'auto' ? null : value)}
            options={[
              {
                value: 'auto',
                label: t('settings.currency.auto'),
                description: `${symbolOf(deviceCurrency())} ${deviceCurrency()}`,
              },
              ...CURRENCIES.map((c) => ({ value: c.code, label: `${c.symbol}  ${c.code}` })),
            ]}
          />
        </View>

        <ListGroup title={t('settings.organize')}>
          <ListRow
            icon={FolderCog}
            title={t('settings.manageCategories')}
            onPress={() => router.push('/categories/manage')}
          />
          <ListRow
            icon={Vibrate}
            title={t('settings.haptics')}
            trailing={
              <Switch
                value={hapticsOn}
                onValueChange={(v) => {
                  setHaptics(v);
                  if (v) haptics.selection();
                }}
                trackColor={{ true: colors.accent, false: colors.borderStrong }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('settings.haptics')}
              />
            }
          />
        </ListGroup>

        <ListGroup title={t('settings.data')} footer={t('settings.offline')}>
          <ListRow
            icon={Download}
            title={t('settings.export')}
            subtitle={t('settings.exportBody')}
            onPress={busy ? undefined : onExport}
            trailing={busy === 'export' ? <ActivityIndicator color={colors.accent} /> : undefined}
          />
          <ListRow
            icon={Upload}
            title={t('settings.import')}
            subtitle={t('settings.importBody')}
            onPress={busy ? undefined : onImport}
            trailing={busy === 'import' ? <ActivityIndicator color={colors.accent} /> : undefined}
          />
          {demoCount > 0 ? (
            <ListRow
              icon={Sparkles}
              title={t('settings.removeDemo')}
              value={String(demoCount)}
              onPress={onRemoveDemo}
            />
          ) : null}
        </ListGroup>

        <ListGroup footer={t('settings.erase.hint')}>
          <ListRow
            icon={Trash2}
            title={t('settings.erase')}
            subtitle={t('settings.eraseBody')}
            destructive
            onPress={busy ? undefined : onErase}
            trailing={busy === 'erase' ? <ActivityIndicator color={colors.danger} /> : undefined}
          />
        </ListGroup>

        <ListGroup title={t('settings.about')}>
          <ListRow icon={Shield} title={t('settings.privacy')} onPress={() => router.push('/settings/privacy')} />
          <ListRow icon={Info} title={t('settings.aboutFoltiva')} onPress={() => router.push('/settings/about')} />
          <ListRow icon={WalletCards} title={t('settings.version')} value={version} chevron={false} />
        </ListGroup>

        <View style={[styles.brand, { borderRadius: radius.lg }]}>
          <AppText variant="bodyStrong" color="textSecondary">
            {APP_FULL_NAME}
          </AppText>
          <AppText variant="micro" color="textTertiary" style={styles.tagline}>
            {t('app.tagline')}
          </AppText>
          <AppText variant="caption" color="textTertiary">
            {t('app.subtitle')}
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  tagline: { letterSpacing: 1.2 },
  content: { paddingHorizontal: 20, paddingBottom: 48, gap: 24, maxWidth: 640, width: '100%', alignSelf: 'center' },
  block: { gap: 8 },
  label: { marginLeft: 16 },
  brand: { alignItems: 'center', gap: 2, paddingVertical: 12 },
});
