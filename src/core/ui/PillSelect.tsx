import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, fontFamily, radius, shadow } from '@/src/core/theme';

/** Compact inline pill that opens a bottom sheet of options. */
export function PillSelect<T extends string>({
  value,
  options,
  onChange,
  accessibilityLabel,
}: {
  value: T;
  options: readonly { value: T; label: string; sublabel?: string }[];
  onChange: (next: T) => void;
  accessibilityLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const selected = options.find((option) => option.value === value);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? 'Choose view'}
        style={({ pressed }) => [s.trigger, pressed ? { opacity: 0.85 } : null]}
      >
        <Text style={s.triggerText} numberOfLines={1}>
          {selected?.label ?? 'Select'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={COLORS.forest} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={s.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={s.handle} />
            <ScrollView showsVerticalScrollIndicator={false}>
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [s.row, pressed ? { opacity: 0.85 } : null]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.rowLabel, active ? { fontFamily: fontFamily.bold } : null]}>
                        {option.label}
                      </Text>
                      {option.sublabel ? <Text style={s.rowSub}>{option.sublabel}</Text> : null}
                    </View>
                    {active ? <Ionicons name="checkmark" size={18} color={COLORS.forest} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  trigger: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  triggerText: { fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 18, color: COLORS.text },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: COLORS.overlay },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '75%',
    ...shadow.lg,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowLabel: { fontFamily: fontFamily.semiBold, fontSize: 14, lineHeight: 20, color: COLORS.text },
  rowSub: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary, marginTop: 2 },
});
