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
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.md - 3,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  inputFocused: { borderColor: COLORS.primary },
  inputError: { borderColor: COLORS.error },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: COLORS.error,
    marginTop: 4,
  },
});
