import { forwardRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius, spacing } from '@/src/core/theme';

type Props = TextInputProps & {
  label: string;
  iconName?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
};

export const LabeledInput = forwardRef<TextInputInstance, Props>(function LabeledInput(
  { label, iconName, style, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={s.wrap}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.field, focused ? s.fieldFocused : null]}>
        {iconName ? (
          <MaterialCommunityIcons
            name={iconName}
            size={18}
            color={focused ? COLORS.forest : COLORS.textMuted}
            style={{ marginLeft: 14 }}
          />
        ) : null}
        <TextInput
          ref={ref}
          placeholderTextColor={COLORS.textMuted}
          underlineColorAndroid="transparent"
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[s.input, !iconName && { paddingLeft: 16 }, style]}
          {...rest}
        />
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.text,
    marginBottom: 8,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    backgroundColor: COLORS.soft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fieldFocused: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.forest,
  },
  input: {
    flex: 1,
    minHeight: 50,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
});
