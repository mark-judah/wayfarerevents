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
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTokens } from '@/src/core/theme';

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

/** App select — same field chrome as the Input primitive. */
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
  const t = useTokens();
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
    <View style={{ marginBottom: t.spacing[4] }}>
      {label ? (
        <Text
          style={{
            color: t.colors.textSecondary,
            ...t.typography.labelSmall,
            marginBottom: t.spacing[2],
          }}
        >
          {label}
        </Text>
      ) : null}
      <Pressable
        onPress={() => {
          if (disabled) return;
          setSearch('');
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={label || placeholder || 'Select'}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing[2],
          minHeight: 48,
          paddingHorizontal: t.spacing[4],
          borderRadius: t.radii.md,
          borderWidth: 1,
          borderColor: t.colors.borderPrimary,
          backgroundColor: t.colors.surfaceInput,
          opacity: disabled ? 0.36 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        {iconName ? (
          <MaterialCommunityIcons name={iconName} size={18} color={t.colors.textMuted} />
        ) : null}
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: selected ? t.colors.textPrimary : t.colors.textPlaceholder,
            ...t.typography.bodyMedium,
          }}
        >
          {selected?.label ?? placeholder ?? 'Select…'}
        </Text>
        <Ionicons name="chevron-down" size={18} color={t.colors.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.surfaceOverlay }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
          <View
            style={{
              backgroundColor: t.colors.surfaceElevated,
              borderTopLeftRadius: t.radii.xl,
              borderTopRightRadius: t.radii.xl,
              maxHeight: '75%',
              paddingHorizontal: t.spacing[5],
              paddingTop: t.spacing[3],
              paddingBottom: Math.max(insets.bottom, t.spacing[5]),
            }}
          >
            <View style={{ width: 36, height: 4, borderRadius: t.radii.full, backgroundColor: t.colors.borderPrimary, alignSelf: 'center', marginBottom: t.spacing[3] }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing[3] }}>
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: t.colors.textPrimary,
                  ...t.typography.headingLargeEmphasized,
                }}
              >
                {label || 'Select'}
              </Text>
              <Pressable
                onPress={close}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={22} color={t.colors.textSecondary} />
              </Pressable>
            </View>

            {searchable ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: t.spacing[2],
                  backgroundColor: t.colors.surfaceInput,
                  borderRadius: t.radii.md,
                  borderWidth: 1,
                  borderColor: t.colors.borderPrimary,
                  paddingHorizontal: t.spacing[4],
                  minHeight: 48,
                  marginBottom: t.spacing[3],
                }}
              >
                <Ionicons name="search" size={18} color={t.colors.textMuted} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search…"
                  placeholderTextColor={t.colors.textPlaceholder}
                  underlineColorAndroid="transparent"
                  style={{
                    flex: 1,
                    color: t.colors.textPrimary,
                    ...t.typography.bodyMedium,
                    paddingVertical: t.spacing[2],
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {search ? (
                  <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Clear search">
                    <Ionicons name="close-circle" size={20} color={t.colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <FlatList
              data={filtered}
              keyExtractor={(it) => it.value}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={!hideScrollbar}
              ItemSeparatorComponent={() => (
                <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.colors.borderSecondary }} />
              )}
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.value);
                      close();
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: t.spacing[3],
                      minHeight: 48,
                      paddingVertical: t.spacing[3],
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: t.colors.textPrimary,
                          ...t.typography.bodyMedium,
                          fontFamily: isSelected ? t.fontFamilies.sans600 : t.fontFamilies.sans,
                        }}
                      >
                        {item.parts
                          ? item.parts.map((p, i) => (
                              <Text key={i} style={{ fontFamily: p.bold || p.semi ? t.fontFamilies.sans600 : t.fontFamilies.sans }}>
                                {p.text}
                              </Text>
                            ))
                          : item.label}
                      </Text>
                      {item.sublabel || item.subParts || item.corner ? (
                        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing[2], marginTop: 2 }}>
                          <Text
                            style={{
                              flex: 1,
                              color: t.colors.textSecondary,
                              ...t.typography.bodySm,
                            }}
                          >
                            {item.subParts
                              ? item.subParts.map((p, i) => (
                                  <Text key={i} style={[{ fontFamily: p.bold || p.semi ? t.fontFamilies.sans600 : t.fontFamilies.sans }, p.color ? { color: p.color } : null]}>
                                    {p.text}
                                  </Text>
                                ))
                              : (item.sublabel ?? '')}
                          </Text>
                          {item.corner ? (
                            <Text style={{ color: t.colors.textPrimary, fontFamily: t.fontFamilies.mono, fontSize: 11 }}>
                              {item.corner}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                    {isSelected ? <Ionicons name="checkmark" size={18} color={t.colors.interactivePrimary} /> : null}
                  </Pressable>
                );
              }}
              ListEmptyComponent={
                <View style={{ paddingVertical: t.spacing[8], alignItems: 'center' }}>
                  <Text style={{ color: t.colors.textSecondary, ...t.typography.bodySm }}>
                    No matches.
                  </Text>
                </View>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
