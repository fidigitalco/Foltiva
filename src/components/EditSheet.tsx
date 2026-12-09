import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/hooks/useT';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { Button } from './Button';

interface EditSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave?: () => void;
  saveDisabled?: boolean;
  /** Extra action under Save (e.g. delete). */
  footer?: ReactNode;
  children: ReactNode;
}

/** A bottom sheet for correcting one value in place. */
export const EditSheet = ({ visible, title, onClose, onSave, saveDisabled, footer, children }: EditSheetProps) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <Pressable
          style={[styles.flex, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityLabel={t('common.close')}
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, borderColor: colors.borderStrong, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.borderStrong }]} />
          <AppText variant="subheading" accessibilityRole="header">
            {title}
          </AppText>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
          {onSave ? <Button label={t('common.save')} onPress={onSave} disabled={saveDisabled} /> : null}
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 14,
    maxHeight: '85%',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 4 },
  body: { gap: 14 },
});
