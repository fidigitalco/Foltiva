import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

interface TextFieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string | null;
  optionalLabel?: string;
  trailing?: ReactNode;
  mono?: boolean;
}

export const TextField = ({
  label,
  hint,
  error,
  optionalLabel,
  trailing,
  mono,
  style,
  multiline,
  ...rest
}: TextFieldProps) => {
  const { colors, radius, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
        {optionalLabel ? (
          <AppText variant="caption" color="textTertiary">
            {optionalLabel}
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.field,
          {
            backgroundColor: colors.input,
            borderRadius: radius.md,
            borderColor: error ? colors.danger : focused ? colors.accent : colors.borderStrong,
            minHeight: multiline ? 96 : 50,
            alignItems: multiline ? 'flex-start' : 'center',
          },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          style={[
            mono ? typography.mono : typography.body,
            styles.input,
            { color: colors.text, textAlignVertical: multiline ? 'top' : 'center' },
            multiline && styles.multiline,
            style,
          ]}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
        />
        {trailing}
      </View>
      {error ? (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textTertiary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  field: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, gap: 8 },
  input: { flex: 1, paddingVertical: 12 },
  multiline: { minHeight: 80 },
});
