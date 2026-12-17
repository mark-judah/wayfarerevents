import { forwardRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { borderRadius, COLORS, fontFamily, spacing } from '@/src/core/theme';

type Props = TextInputProps & {
  label: string;
  iconName?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
};

export const LabeledInput = forwardRef<TextInputInstance, Props>(function LabeledInput(
  { label, iconName, style, ...rest },
  ref,
) {
  return (
    <View style={s.wrap}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={s.field}>
        {iconName ? (
          <MaterialCommunityIcons
            name={iconName}
            size={18}
            color={COLORS.textMuted}
            style={{ marginLeft: spacing.md }}
          />
        ) : null}
        <TextInput
          ref={ref}
          placeholderTextColor={COLORS.textMuted}
        underlineColorAndroid="transparent"
          style={[s.input, !iconName && { paddingLeft: spacing.md }, style]}
          {...rest}
        />
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: {
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.text,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
});
