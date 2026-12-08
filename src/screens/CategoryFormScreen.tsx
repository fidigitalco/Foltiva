import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { ColorPicker } from '@/components/ColorPicker';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { CATEGORY_COLORS, CUSTOM_CATEGORY_ICONS } from '@/constants/categories';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { haptics } from '@/services/hapticsService';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryIconName } from '@/types';
import { withAlpha } from '@/utils/color';
import { normalizeForSearch } from '@/utils/text';

export const CategoryFormScreen = () => {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { colors, radius } = useTheme();
  const { categories, byId, label } = useCategories();
  const saveCategory = useWalletStore((s) => s.saveCategory);
  const existing = id ? byId[id] : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState<CategoryIconName>(existing?.icon ?? 'tag');
  const [color, setColor] = useState<string>(existing?.color ?? CATEGORY_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t('form.nameRequired'));
      haptics.error();
      return;
    }
    const clash = categories.some(
      (c) => c.id !== existing?.id && normalizeForSearch(label(c)) === normalizeForSearch(trimmed),
    );
    if (clash) {
      setError(t('categories.exists'));
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      await saveCategory({ id: existing?.id, name: trimmed, icon, color });
      haptics.success();
      toast.success(t('categories.saved'));
      router.back();
    } catch {
      setSaving(false);
      toast.error(t('error.generic'));
    }
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top > 30 ? 8 : insets.top }]}>
      <ScreenHeader title={existing ? t('categories.edit') : t('categories.new')} leading="close" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.previewWrap}>
            <View style={[styles.preview, { backgroundColor: withAlpha(color, 0.16), borderRadius: radius.xl }]}>
              <CategoryIcon name={icon} size={34} color={color} />
            </View>
            <AppText variant="heading" numberOfLines={1}>
              {name.trim() || t('categories.name')}
            </AppText>
          </View>

          <TextField
            label={t('categories.name')}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            error={error}
            maxLength={30}
            autoFocus={!existing}
            returnKeyType="done"
            onSubmitEditing={save}
          />

          <View style={styles.section}>
            <AppText variant="caption" color="textSecondary">
              {t('categories.icon')}
            </AppText>
            <View style={styles.icons}>
              {CUSTOM_CATEGORY_ICONS.map((name) => {
                const selected = name === icon;
                return (
                  <PressableScale
                    key={name}
                    scaleTo={0.9}
                    onPress={() => {
                      haptics.selection();
                      setIcon(name);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={name}
                    style={[
                      styles.iconCell,
                      {
                        borderRadius: radius.md,
                        backgroundColor: selected ? withAlpha(color, 0.18) : colors.surface,
                        borderColor: selected ? color : colors.border,
                      },
                    ]}
                  >
                    <CategoryIcon name={name} size={22} color={selected ? color : colors.textSecondary} />
                  </PressableScale>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <AppText variant="caption" color="textSecondary">
              {t('categories.color')}
            </AppText>
            <ColorPicker colors={CATEGORY_COLORS} value={color} onChange={setColor} />
          </View>

          <Button label={t('common.save')} onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 22, paddingTop: 8 },
  previewWrap: { alignItems: 'center', gap: 12, paddingVertical: 8 },
  preview: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconCell: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
