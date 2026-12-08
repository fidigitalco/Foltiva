import { useRouter } from 'expo-router';
import { Plus, Trash2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { IconButton } from '@/components/IconButton';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { plural } from '@/i18n';
import { haptics } from '@/services/hapticsService';
import { toast } from '@/store/toastStore';
import { useWalletStore } from '@/store/walletStore';
import { confirm } from '@/utils/confirm';
import type { Category } from '@/types';
import { withAlpha } from '@/utils/color';

const Badge = ({ category }: { category: Category }) => (
  <View style={[styles.badge, { backgroundColor: withAlpha(category.color, 0.16) }]}>
    <CategoryIcon name={category.icon} size={17} color={category.color} />
  </View>
);

export const ManageCategoriesScreen = () => {
  const router = useRouter();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { categories, label } = useCategories();
  const cards = useWalletStore((s) => s.cards);
  const deleteCategory = useWalletStore((s) => s.deleteCategory);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    cards.forEach((c) => {
      m[c.categoryId] = (m[c.categoryId] ?? 0) + 1;
    });
    return m;
  }, [cards]);

  const builtIn = categories.filter((c) => !c.isCustom);
  const custom = categories.filter((c) => c.isCustom);

  const remove = async (c: Category) => {
    haptics.warning();
    const ok = await confirm({
      title: t('categories.delete.title'),
      message: t('categories.delete.body', { name: c.name }),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteCategory(c.id);
      toast.success(t('categories.deleted'));
    } catch {
      toast.error(t('error.generic'));
    }
  };

  return (
    <View style={[styles.flex, { paddingTop: insets.top }]}>
      <ScreenHeader
        title={t('settings.manageCategories')}
        trailing={
          <IconButton
            icon={Plus}
            tone="accent"
            label={t('categories.new')}
            onPress={() => router.push('/categories/form')}
          />
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <ListGroup title={t('categories.custom')}>
          {custom.length === 0 ? (
            <View style={styles.emptyCustom}>
              <AppText variant="callout" color="textSecondary">
                {t('categories.noCustom')}
              </AppText>
              <Button
                label={t('categories.new')}
                icon={Plus}
                size="md"
                onPress={() => router.push('/categories/form')}
              />
            </View>
          ) : (
            custom.map((c) => (
              <ListRow
                key={c.id}
                title={c.name}
                subtitle={plural(t, 'categories.count', counts[c.id] ?? 0)}
                onPress={() => router.push({ pathname: '/categories/form', params: { id: c.id } })}
                trailing={<Badge category={c} />}
                accessory={
                  <IconButton
                    icon={Trash2}
                    tone="danger"
                    size={34}
                    label={`${t('common.delete')} ${c.name}`}
                    onPress={() => remove(c)}
                  />
                }
              />
            ))
          )}
        </ListGroup>

        <ListGroup title={t('categories.builtIn')}>
          {builtIn.map((c) => (
            <ListRow
              key={c.id}
              title={label(c)}
              value={String(counts[c.id] ?? 0)}
              chevron={false}
              trailing={<Badge category={c} />}
            />
          ))}
        </ListGroup>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 24, paddingTop: 8 },
  badge: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  emptyCustom: { padding: 16, gap: 12 },
});
