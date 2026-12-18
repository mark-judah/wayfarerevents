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
import { listItems, type CatalogItem } from '@/src/tenants/wayfarer/api/costs-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';

type Props = {
  label: string;
  value: CatalogItem | null;
  onChange: (value: CatalogItem | null) => void;
  placeholder?: string;
};

/** Searchable picker over ERPNext Items (server-side search, 200 per page). */
export function ItemPicker({ label, value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (text: string) => {
    const current = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const rows = await listItems(text.trim());
      if (current !== seq.current) return;
      setOptions(rows.filter((item) => !item.disabled));
    } catch (err) {
      if (current !== seq.current) return;
      setError(err instanceof Error ? err.message : 'Could not load items.');
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }, []);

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

  const select = (item: CatalogItem) => {
    onChange(item);
    closePicker();
  };

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        onPress={() => {
          setOpen(true);
          setQuery('');
          setOptions([]);
          setError(null);
        }}
        android_ripple={{ color: COLORS.primaryContainer }}
        style={s.field}
      >
        <Text style={[s.value, !value && s.placeholder]} numberOfLines={1}>
          {value
            ? value.standardRate > 0
              ? `${value.name} · ${formatMoney(value.standardRate)}`
              : value.name
            : placeholder ?? 'Select an item'}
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
                placeholder="Search ERP items by name or code…"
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
                keyExtractor={(item) => item.id}
                keyboardShouldPersistTaps="handled"
                ItemSeparatorComponent={() => <View style={s.sep} />}
                renderItem={({ item }) => (
                  <Pressable onPress={() => select(item)} style={s.row}>
                    <View style={s.rowBody}>
                      <Text style={s.rowLabel} numberOfLines={1}>{item.name}</Text>
                      <Text style={s.rowDetail} numberOfLines={1}>
                        {[
                          item.itemCode,
                          item.uom,
                          item.standardRate > 0 ? formatMoney(item.standardRate) : 'No rate',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={s.empty}>No items match that search.</Text>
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
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.soft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 48,
    overflow: 'hidden',
  },
  value: { flex: 1, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.text },
  placeholder: { color: COLORS.textMuted },
  overlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '80%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: spacing.lg,
    ...shadow.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sheetTitle: { fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 26, color: COLORS.text },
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
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    minHeight: 48,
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
  rowBody: { flex: 1, minWidth: 0 },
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
