import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryPicker } from '@/components/CategoryPicker';
import { Chip } from '@/components/Chip';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { OTHER_CATEGORY_ID } from '@/constants/categories';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import { useReceiptStore } from '@/store/receiptStore';
import { appCurrency, useSettingsStore } from '@/store/settingsStore';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { parseAmount } from '@/utils/balance';
import { symbolOf } from '@/utils/currency';
import { parseDateTimeInput, toDateTimeInput } from '@/utils/dates';

/** Record a spend by hand (no receipt). Optional `cardId` prefills store and category. */
export const ManualSpendScreen = () => {
  const params = useLocalSearchParams<{ cardId?: string }>();
  const router = useRouter();
  const t = useT();
  const currency = useSettingsStore(appCurrency);
  const insets = useSafeAreaInsets();
  const cards = useWalletStore((s) => s.cards);
  const userCards = useMemo(() => cards.filter((c) => !c.isDemo), [cards]);
  const initialCard = params.cardId ? cards.find((c) => c.id === params.cardId) : undefined;

  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState(initialCard?.name ?? '');
  const [cardId, setCardId] = useState<string | null>(initialCard?.id ?? null);
  const [categoryId, setCategoryId] = useState(initialCard?.categoryId ?? OTHER_CATEGORY_ID);
  const [date, setDate] = useState(() => toDateTimeInput(Date.now()));
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const value = parseAmount(amount);
  const at = parseDateTimeInput(date);
  const amountError = (submitted || amount.trim()) && (value === null || value <= 0) ? t('spend.amountInvalid') : null;
  const dateError = date.trim() && at === null ? t('receipt.dateInvalid') : null;

  const pickCard = (id: string | null) => {
    setCardId(id);
    const card = id ? cards.find((c) => c.id === id) : undefined;
    if (card) {
      setMerchant(card.name);
      setCategoryId(card.categoryId);
    }
  };

  const save = async () => {
    setSubmitted(true);
    if (value === null || value <= 0 || at === null) return;
    setSaving(true);
    try {
      await useReceiptStore.getState().addManual({
        amount: value,
        merchant,
        cardId,
        categoryId,
        purchasedAt: at,
        currency,
        note,
      });
      haptics.success();
      toast.success(t('spend.saved'));
      router.back();
    } catch {
      setSaving(false);
      toast.error(t('error.generic'));
    }
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={t('spend.manual')} leading="close" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          label={`${t('spend.amount')} (${symbolOf(currency)})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
          autoFocus
          error={amountError}
        />
        {userCards.length > 0 ? (
          <View style={styles.block}>
            <AppText variant="caption" color="textSecondary">
              {t('receipt.card')}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label={t('receipt.noCard')} selected={cardId === null} onPress={() => pickCard(null)} />
              {userCards.map((c) => (
                <Chip key={c.id} label={c.name} selected={cardId === c.id} onPress={() => pickCard(c.id)} />
              ))}
            </ScrollView>
          </View>
        ) : null}
        <TextField
          label={t('receipt.merchant')}
          value={merchant}
          onChangeText={setMerchant}
          maxLength={60}
          placeholder={t('spend.merchantPlaceholder')}
        />
        <View style={styles.block}>
          <AppText variant="caption" color="textSecondary">
            {t('receipt.category')}
          </AppText>
          <CategoryPicker value={categoryId} onChange={setCategoryId} />
        </View>
        <TextField
          label={t('receipt.date')}
          hint={t('receipt.dateHint')}
          value={date}
          onChangeText={setDate}
          keyboardType="numbers-and-punctuation"
          error={dateError}
        />
        <TextField
          label={t('spend.note')}
          value={note}
          onChangeText={setNote}
          maxLength={120}
          optionalLabel={t('common.optional')}
        />
        <Button label={t('common.save')} onPress={save} loading={saving} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 16, paddingTop: 4 },
  block: { gap: 8 },
  chips: { gap: 8, paddingRight: 8 },
});
