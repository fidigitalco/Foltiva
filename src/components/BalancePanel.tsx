import { useRouter } from 'expo-router';
import { History, Lock, Trash2, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/hooks/useT';
import { localeTag } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { useEntitlementStore } from '@/store/entitlementStore';
import { useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { ProRequiredError, useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { Card } from '@/types';
import { formatAmount, formatBalance, formatDelta, parseAmount } from '@/utils/balance';
import { AppText } from './AppText';
import { Button } from './Button';
import { PressableScale } from './PressableScale';
import { TextField } from './TextField';

const HISTORY_PREVIEW = 8;

/**
 * Balance block on the card detail screen (Pro). Without Pro an existing balance and its history
 * stay visible (read-only); only recording a new balance is locked.
 */
export const BalancePanel = ({ card }: { card: Card }) => {
  const t = useT();
  const router = useRouter();
  const { colors, radius } = useTheme();
  const isPro = useEntitlementStore((s) => s.isPro);
  const language = useSettingsStore((s) => s.language);
  const allHistory = useWalletStore((s) => s.balanceHistory);
  const updateBalance = useWalletStore((s) => s.updateBalance);
  const deleteBalanceEntry = useWalletStore((s) => s.deleteBalanceEntry);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const locale = localeTag(language);

  const history = useMemo(() => allHistory.filter((e) => e.cardId === card.id), [allHistory, card.id]);
  const hasBalance = card.balance !== null;

  // Nothing to show for free users without a balance: keep the detail screen clean.
  if (!isPro && !hasBalance && history.length === 0) {
    return (
      <PressableScale
        onPress={() => router.push('/pro')}
        accessibilityRole="button"
        accessibilityLabel={`${t('balance.track')}, Pro`}
        style={[
          styles.box,
          styles.row,
          { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg },
        ]}
      >
        <Lock size={16} color={colors.textSecondary} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('balance.track')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('balance.proHint')}
          </AppText>
        </View>
        <View style={[styles.proTag, { backgroundColor: colors.accentSoft }]}>
          <AppText variant="micro" color="accent">
            PRO
          </AppText>
        </View>
      </PressableScale>
    );
  }

  const parsed = text.trim() ? parseAmount(text) : null;
  const error = text.trim() && parsed === null ? t('form.balanceInvalid') : null;

  const save = async () => {
    if (parsed === null) {
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      await updateBalance(card.id, parsed);
      haptics.success();
      toast.success(t('balance.updated'));
      setEditing(false);
      setText('');
    } catch (e) {
      haptics.error();
      if (e instanceof ProRequiredError) router.push('/pro');
      else toast.error(t('error.generic'));
    } finally {
      setSaving(false);
    }
  };

  const startEditing = () => {
    if (!isPro) {
      router.push('/pro');
      return;
    }
    haptics.light();
    setText(card.balance !== null ? String(card.balance) : '');
    setEditing(true);
  };

  const shown = showAll ? history : history.slice(0, HISTORY_PREVIEW);

  return (
    <View
      style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}
    >
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="caption" color="textSecondary">
            {t('balance.title')}
          </AppText>
          <AppText variant="title" style={styles.amount}>
            {hasBalance ? formatBalance(card.balance!, card.balanceUnit, locale) : '—'}
          </AppText>
          <AppText variant="caption" color="textTertiary">
            {t('balance.manualNote')}
          </AppText>
        </View>
        {!editing ? (
          <Button
            label={t('balance.update')}
            size="md"
            variant="secondary"
            icon={isPro ? undefined : Lock}
            onPress={startEditing}
          />
        ) : null}
      </View>

      {editing ? (
        <View style={styles.editor}>
          <TextField
            label={card.balanceUnit ? `${t('balance.new')} (${card.balanceUnit})` : t('balance.new')}
            value={text}
            onChangeText={setText}
            placeholder="0"
            error={error}
            keyboardType="decimal-pad"
            autoFocus
            maxLength={16}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <View style={styles.row}>
            <Button
              label={t('common.cancel')}
              size="md"
              variant="ghost"
              onPress={() => setEditing(false)}
              style={styles.flex}
            />
            <Button
              label={t('common.save')}
              size="md"
              onPress={save}
              loading={saving}
              disabled={parsed === null}
              style={styles.flex}
            />
          </View>
        </View>
      ) : null}

      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <View style={styles.historyHead}>
        <History size={15} color={colors.textSecondary} />
        <AppText variant="caption" color="textSecondary">
          {t('balance.history')}
        </AppText>
      </View>
      {history.length === 0 ? (
        <AppText variant="caption" color="textTertiary">
          {t('balance.empty')}
        </AppText>
      ) : (
        shown.map((entry, i) => {
          const prev = history[history.indexOf(entry) + 1];
          const delta = prev ? entry.amount - prev.amount : null;
          return (
            <View
              key={entry.id}
              style={[
                styles.entry,
                i > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <View style={styles.flex}>
                <AppText variant="bodyStrong" style={styles.tabular}>
                  {formatAmount(entry.amount, locale)}
                  {card.balanceUnit ? ` ${card.balanceUnit}` : ''}
                </AppText>
                <AppText variant="caption" color="textTertiary">
                  {new Date(entry.recordedAt).toLocaleString(locale, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </AppText>
              </View>
              {delta !== null && delta !== 0 ? (
                <View style={styles.delta}>
                  {delta > 0 ? (
                    <TrendingUp size={14} color={colors.accent} />
                  ) : (
                    <TrendingDown size={14} color={colors.danger} />
                  )}
                  <AppText variant="callout" color={delta > 0 ? colors.accent : colors.danger} style={styles.tabular}>
                    {formatDelta(delta, locale)}
                  </AppText>
                </View>
              ) : null}
              {isPro ? (
                <PressableScale
                  onPress={() => {
                    haptics.light();
                    deleteBalanceEntry(entry.id)
                      .then(() => toast.success(t('balance.entryRemoved')))
                      .catch(() => toast.error(t('error.generic')));
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('balance.deleteEntry')}
                  style={styles.trash}
                >
                  <Trash2 size={15} color={colors.textTertiary} />
                </PressableScale>
              ) : null}
            </View>
          );
        })
      )}
      {history.length > HISTORY_PREVIEW ? (
        <Button
          label={showAll ? t('balance.showLess') : t('balance.showAll', { n: history.length })}
          size="md"
          variant="ghost"
          onPress={() => setShowAll((v) => !v)}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: { padding: 16, gap: 12, borderWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontVariant: ['tabular-nums'] },
  editor: { gap: 12 },
  divider: { height: StyleSheet.hairlineWidth },
  historyHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
  trash: { padding: 4 },
  proTag: { borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
});
