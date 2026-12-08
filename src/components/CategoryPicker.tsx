import { Plus } from 'lucide-react-native';
import { ScrollView, StyleSheet } from 'react-native';

import { useCategories } from '@/hooks/useCategories';
import { useT } from '@/hooks/useT';
import { useTheme } from '@/theme/ThemeProvider';
import { CategoryIcon } from './CategoryIcon';
import { Chip } from './Chip';

interface CategoryPickerProps {
  value: string;
  onChange: (id: string) => void;
  onCreate?: () => void;
}

export const CategoryPicker = ({ value, onChange, onCreate }: CategoryPickerProps) => {
  const { categories, label } = useCategories();
  const { colors } = useTheme();
  const t = useT();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {categories.map((c) => {
        const selected = c.id === value;
        return (
          <Chip
            key={c.id}
            label={label(c)}
            selected={selected}
            onPress={() => onChange(c.id)}
            leading={<CategoryIcon name={c.icon} size={14} color={selected ? colors.onAccent : c.color} />}
          />
        );
      })}
      {onCreate ? <Chip label={t('categories.new')} icon={Plus} onPress={onCreate} /> : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 8, paddingRight: 4 },
});
