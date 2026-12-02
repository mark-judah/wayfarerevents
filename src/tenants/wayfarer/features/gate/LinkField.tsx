import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  borderRadius,
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import {
  searchGateLinks,
  type GateLinkDoctype,
  type GateLinkOption,
} from '@/src/tenants/wayfarer/api/gate-api';

type Props = {
  label: string;
  doctype: GateLinkDoctype;
  value: GateLinkOption | null;
  onChange: (value: GateLinkOption | null) => void;
  placeholder?: string;
  employeeType?: 'casual' | 'staff';
  supplierKind?: 'supplier' | 'contractor';
};

/** A searchable Link field: the options come from searchGateLinks, not a static list. */
export function LinkField({
  label,
  doctype,
  value,
  onChange,
  placeholder,
  employeeType,
  supplierKind,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<GateLinkOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(
    async (text: string) => {
      const current = ++seq.current;
      setLoading(true);
      setError(null);
      try {
        const rows = await searchGateLinks({
          doctype,
          q: text.trim(),
          employeeType,
          supplierKind,
        });
        if (current !== seq.current) return;
        setOptions(rows);
      } catch (err) {
        if (current !== seq.current) return;
        setError(err instanceof Error ? err.message : 'Could not load options.');
      } finally {
        if (current === seq.current) setLoading(false);
      }
    },
    [doctype, employeeType, supplierKind],
  );

  // Autocomplete: search after the last keystroke, and immediately when the
  // sheet opens or the query is cleared. Keeping the old options visible while
  // the next page loads stops the list flashing on every character.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      void load(query);
    }, query.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [load, open, query]);

  const closePicker = () => {
    seq.current += 1;
    setOpen(false);
    setQuery('');
    setOptions([]);
    setError(null);
    setLoading(false);
    Keyboard.dismiss();
  };

  const openPicker = () => {
    setOpen(true);
    setQuery('');
    setOptions([]);
    setError(null);
  };

  const select = (option: GateLinkOption) => {
    onChange(option);
    closePicker();
  };

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={openPicker}
        android_ripple={{ color: COLORS.primaryContainer }}
        style={s.field}
      >
        <Text style={[s.value, !value && s.placeholder]} numberOfLines={1}>
          {value ? value.label : placeholder ?? 'Select…'}
        </Text>
        {value ? (
          <Pressable
            onPress={() => onChange(null)}
            hitSlop={8}
            accessibilityLabel={`Clear ${label}`}
          >
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </Pressable>
        ) : (
          <Ionicons name="chevron-down" size={18} color={COLORS.textMuted} />
        )}
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={closePicker}>
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={closePicker} />
          <View style={s.sheet}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>{label}</Text>
              <Pressable onPress={closePicker} hitSlop={10} style={s.close}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <View style={s.search}>
              <Ionicons name="search" size={18} color={COLORS.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={`Search ${label.toLowerCase()}…`}
                placeholderTextColor={COLORS.textMuted}
                underlineColorAndroid="transparent"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => void load(query)}
                style={s.searchInput}
              />
              {query ? (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={8}
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
                </Pressable>
              ) : null}
              {loading ? <ActivityIndicator size="small" color={COLORS.primary} /> : null}
            </View>

            {loading && options.length === 0 ? (
              <ActivityIndicator color={COLORS.primary} style={s.spinner} />
            ) : error ? (
              <Text style={s.error}>{error}</Text>
            ) : (
              <FlatList
                data={options}
                keyExtractor={(option) => option.id}
                keyboardShouldPersistTaps="handled"
                ItemSeparatorComponent={() => <View style={s.sep} />}
                renderItem={({ item }) => (
                  <Pressable onPress={() => select(item)} style={s.row}>
                    <View style={s.rowBody}>
                      <Text style={s.rowLabel} numberOfLines={1}>{item.label}</Text>
                      <Text style={s.rowDetail} numberOfLines={1}>
                        {item.detail || item.id}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={s.empty}>
                    No matches. Try another search, or leave this link empty.
                  </Text>
                }
              />
            )}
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
    gap: spacing.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: borderRadius.md,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.md - 3,
    minHeight: 52,
    overflow: 'hidden',
  },
  value: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  placeholder: { color: COLORS.textMuted },
  overlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '80%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.lg,
    ...shadow.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sheetTitle: { fontFamily: fontFamily.serifBold, fontSize: 20, color: COLORS.text },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    padding: 0,
  },
  spinner: { paddingVertical: spacing.xl },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.danger,
    paddingVertical: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  rowBody: { flex: 1 },
  rowLabel: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  rowDetail: { fontFamily: fontFamily.regular, fontSize: 11, color: COLORS.textMuted, marginTop: 1 },
  sep: { height: 1, backgroundColor: COLORS.border },
  empty: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textMuted,
    paddingVertical: spacing.lg,
    textAlign: 'center',
  },
});
