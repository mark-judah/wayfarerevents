import { forwardRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { COLORS, fontFamily, radius } from '@/src/core/theme';

type Props = TextInputProps & {
  label?: string;
  error?: string | null;
};

export const Input = forwardRef<TextInputInstance, Props>(function Input(
  { label, error, style, onFocus, onBlur, multiline, ...rest },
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
        multiline={multiline}
        style={[
          s.input,
          multiline ? s.area : null,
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
  wrap: { marginBottom: 16 },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
    backgroundColor: COLORS.soft,
  },
  area: { minHeight: 96, textAlignVertical: 'top' },
  inputFocused: { borderColor: COLORS.ink, backgroundColor: COLORS.surface },
  inputError: { borderColor: COLORS.error },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.error,
    marginTop: 4,
  },
});
