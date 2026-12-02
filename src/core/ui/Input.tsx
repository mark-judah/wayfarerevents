import { forwardRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

type Props = TextInputProps & {
  label?: string;
  error?: string | null;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  { label, error, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={s.wrap}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={COLORS.textMuted}
        underlineColorAndroid="transparent"
        style={[
          s.input,
          focused ? s.inputFocused : null,
          error ? s.inputError : null,
          style,
        ]}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...rest}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: COLORS.outline,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  inputFocused: { borderColor: COLORS.primary, borderWidth: 2, paddingHorizontal: 15, paddingVertical: 11 },
  inputError: { borderColor: COLORS.error, borderWidth: 2, paddingHorizontal: 15, paddingVertical: 11 },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.error,
    marginTop: 4,
  },
});
