import { useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { borderRadius, COLORS, fontFamily, fontSize, shadow, spacing } from '@/src/core/theme';

type LabelPart = { text: string; bold?: boolean; semi?: boolean; color?: string };
type Option = {
  label: string;
  value: string;
  sublabel?: string;
  subParts?: LabelPart[];
  parts?: LabelPart[];
  corner?: string;
};

type Props = {
  label: string;
  value: string | null;
  options: Option[];
  placeholder?: string;
  iconName?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  searchable?: boolean;
  hideScrollbar?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
};

export function Dropdown({
  label,
  value,
  options,
  placeholder,
  iconName,
  searchable = true,
  hideScrollbar,
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const insets = useSafeAreaInsets();
  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    if (!searchable || !search.trim()) return options;
    const q = search.toLowerCase();
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q),
    );
  }, [options, search, searchable]);

  const close = () => {
    setSearch('');
    setOpen(false);
    Keyboard.dismiss();
  };

  return (
    <View style={s.wrap}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable
        onPress={() => {
          if (disabled) return;
          setSearch('');
          setOpen(true);
        }}
        android_ripple={{ color: COLORS.primaryContainer }}
        style={[s.field, disabled && s.fieldDisabled]}
      >
        {iconName ? (
          <MaterialCommunityIcons
            name={iconName}
            size={18}
            color={COLORS.textMuted}
            style={{ marginRight: spacing.sm }}
          />
        ) : null}
        <Text
          style={[s.value, !selected && s.placeholder]}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder ?? 'Select…'}
        </Text>
        <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
          <View style={[s.sheet, { paddingBottom: insets.bottom }]}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>{label || 'Select'}</Text>
              <TouchableOpacity onPress={close} style={s.closeBtn} activeOpacity={0.7}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {searchable ? (
              <View style={s.searchWrap}>
                <Ionicons name="search" size={18} color={COLORS.textMuted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search…"
                  placeholderTextColor={COLORS.textMuted}
                  underlineColorAndroid="transparent"
                  style={s.search}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {search ? (
                  <Pressable
                    onPress={() => setSearch('')}
                    hitSlop={8}
                    accessibilityLabel="Clear search"
                  >
                    <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <FlatList
              data={filtered}
              keyExtractor={(it) => it.value}
              ItemSeparatorComponent={() => <View style={s.sep} />}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={!hideScrollbar}
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <TouchableOpacity
                    onPress={() => {
                      onChange(item.value);
                      close();
                    }}
                    activeOpacity={0.7}
                    style={s.row}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[s.rowText, isSelected && { fontFamily: fontFamily.semiBold }]}>
                        {item.parts
                          ? item.parts.map((p, i) => (
                              <Text key={i} style={p.bold ? s.rowBold : p.semi ? s.rowSemi : undefined}>
                                {p.text}
                              </Text>
                            ))
                          : item.label}
                      </Text>
                      {item.sublabel || item.subParts || item.corner ? (
                        <View style={s.rowFoot}>
                          <Text style={[s.rowSub, { flex: 1 }]}>
                            {item.subParts
                              ? item.subParts.map((p, i) => (
                                  <Text key={i} style={[p.bold && s.rowBold, p.color ? { color: p.color } : null]}>
                                    {p.text}
                                  </Text>
                                ))
                              : (item.sublabel ?? '')}
                          </Text>
                          {item.corner ? <Text style={s.rowCorner}>{item.corner}</Text> : null}
                        </View>
                      ) : null}
                    </View>
                    {isSelected ? <Ionicons name="checkmark" size={18} color={COLORS.primary} /> : null}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={s.empty}>
                  <Text style={s.emptyText}>No matches.</Text>
                </View>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: borderRadius.md,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: spacing.md - 2,
    minHeight: 52,
    overflow: 'hidden',
  },
  fieldDisabled: { opacity: 0.55 },
  value: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    paddingVertical: spacing.sm + 2,
  },
  placeholder: { color: COLORS.textSecondary },
  overlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    maxHeight: '75%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    ...shadow.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sheetTitle: { fontFamily: fontFamily.serifBold, fontSize: 20, color: COLORS.text },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  search: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text, padding: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  rowText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  rowBold: { fontFamily: fontFamily.bold },
  rowSemi: { fontFamily: fontFamily.semiBold },
  rowSub: { fontFamily: fontFamily.regular, fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  rowFoot: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  rowCorner: { fontFamily: fontFamily.bold, fontSize: fontSize.xs, color: COLORS.text, marginTop: 2 },
  sep: { height: 1, backgroundColor: COLORS.border },
  empty: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.textSecondary },
});
