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
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';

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
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: spacing.sm,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  input: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    color: COLORS.text,
    padding: spacing.md,
  },
});
