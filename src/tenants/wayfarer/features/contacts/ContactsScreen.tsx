import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { IconButton } from '@/src/core/ui/IconButton';
import { SearchField } from '@/src/core/ui/SearchField';
import { Spinner } from '@/src/core/ui/Spinner';
import { dateOnly, formatDateShort } from '@/src/core/date';
import { useAuthStore } from '@/src/core/auth/store';
import { borderRadius, COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  canViewContacts,
  resolveRole,
} from '@/src/tenants/wayfarer/navigation';
import type { Contact, ContactCategory } from '@/src/tenants/wayfarer/api/contacts-api';
import { initials } from '@/src/tenants/wayfarer/lib/format';
import { useContactsStore } from '@/src/tenants/wayfarer/state/contacts-store';

const CATEGORIES: {
  value: ContactCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: 'employees', label: 'Employees', icon: 'people-outline' },
  { value: 'suppliers', label: 'Suppliers', icon: 'cube-outline' },
  { value: 'contractors', label: 'Contractors', icon: 'construct-outline' },
  { value: 'visitors', label: 'Visitors', icon: 'person-add-outline' },
  { value: 'customers', label: 'Customers', icon: 'storefront-outline' },
  { value: 'events', label: 'Event contacts', icon: 'calendar-outline' },
];

const EMPTY_TEXT: Record<ContactCategory, string> = {
  employees: 'Employees with a phone number or email will appear here.',
  suppliers: 'Supplier contacts captured at the gate or in the supplier record appear here.',
  contractors: 'Contractor contacts with a phone number or email appear here.',
  visitors: 'Visitors checked in at the gate appear here.',
  customers: 'Customers from event enquiries appear here.',
  events: 'Event contacts with a phone number appear here.',
};

function dial(phone: string | null, mode: 'tel' | 'sms') {
  if (!phone) return;
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return;
  void Linking.openURL(`${mode}:${cleaned}`).catch(() => {});
}

function ContactRow({ contact }: { contact: Contact }) {
  return (
    <View style={s.row}>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initials(contact.name)}</Text>
      </View>
      <View style={s.body}>
        <Text style={s.name} numberOfLines={1}>{contact.name}</Text>
        <Text style={s.detail} numberOfLines={1}>
          {[contact.detail, contact.subdetail].filter(Boolean).join(' / ')}
        </Text>
        {contact.phone ? (
          <Text style={s.contactLine} numberOfLines={1}>{contact.phone}</Text>
        ) : contact.email ? (
          <Text style={s.contactLine} numberOfLines={1}>{contact.email}</Text>
        ) : null}
        {contact.lastSeen ? (
          <Text style={s.lastSeen} numberOfLines={1}>
            Last seen {formatDateShort(dateOnly(contact.lastSeen))}
          </Text>
        ) : null}
      </View>
      {contact.phone ? (
        <View style={s.actions}>
          <IconButton
            icon="call-outline"
            label={`Call ${contact.name}`}
            onPress={() => dial(contact.phone, 'tel')}
          />
          <IconButton
            icon="chatbubble-outline"
            label={`Text ${contact.name}`}
            onPress={() => dial(contact.phone, 'sms')}
            color={COLORS.secondaryContainer}
            iconColor={COLORS.onSecondaryContainer}
          />
        </View>
      ) : null}
    </View>
  );
}

export function ContactsScreen() {
  const role = resolveRole(useAuthStore((s) => s.roles));
  const allowed = canViewContacts(role);
  const category = useContactsStore((s) => s.category);
  const items = useContactsStore((s) => s.items);
  const loading = useContactsStore((s) => s.loading);
  const refreshing = useContactsStore((s) => s.refreshing);
  const error = useContactsStore((s) => s.error);
  const load = useContactsStore((s) => s.load);
  const refresh = useContactsStore((s) => s.refresh);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (allowed) void load();
    }, [allowed, load]),
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((contact) =>
      [
        contact.name,
        contact.phone ?? '',
        contact.email ?? '',
        contact.detail,
        contact.subdetail ?? '',
        contact.location ?? '',
      ].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [items, query]);

  if (!allowed) {
    return (
      <Screen
        title="Contacts"
        back
        error="Contacts are available to Directors, project managers and HR managers."
      />
    );
  }

  return (
    <Screen
      title="Contacts"
      scroll={false}
      contentPadded={false}
      error={items.length === 0 ? error : null}
      onRetry={() => load()}
    >
      <View style={s.controls}>
        <Text style={s.filterLabel}>Browse by category</Text>
        <View style={s.categories}>
          {CATEGORIES.map((item) => {
            const active = item.value === category;
            return (
              <Pressable
                key={item.value}
                onPress={() => {
                  setQuery('');
                  void load(item.value);
                }}
                android_ripple={{ color: COLORS.primaryContainer, borderless: false }}
                style={[s.category, active && s.categoryActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${item.label} contacts`}
              >
                <Ionicons
                  name={item.icon}
                  size={20}
                  color={COLORS.primary}
                />
                <Text
                  style={[s.categoryText, active && s.categoryTextActive]}
                  numberOfLines={2}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search this directory"
        />
        {error && items.length > 0 ? (
          <Text style={s.inlineError}>{error}</Text>
        ) : null}
      </View>

      <FlatList
        style={s.list}
        data={visible}
        keyExtractor={(contact) => contact.id}
        renderItem={({ item }) => <ContactRow contact={item} />}
        contentContainerStyle={s.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={
          loading ? (
            <Spinner label="Loading contacts…" />
          ) : (
            <EmptyState
              icon="people-outline"
              title="No contacts"
              body={query.trim() ? 'Nothing matches that search.' : EMPTY_TEXT[category]}
            />
          )
        }
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg },
  filterLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.textSecondary,
    marginBottom: spacing.sm,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  category: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: borderRadius.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    overflow: 'hidden',
  },
  categoryActive: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 2,
    borderColor: COLORS.primary,
    paddingHorizontal: spacing.sm - 1,
    paddingVertical: spacing.sm - 1,
  },
  categoryText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  categoryTextActive: { fontFamily: fontFamily.bold, color: COLORS.primary },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 76,
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.onPrimaryContainer,
  },
  body: { flex: 1 },
  name: { fontFamily: fontFamily.serifBold, fontSize: 16, color: COLORS.text },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  contactLine: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.primary,
    marginTop: 2,
  },
  lastSeen: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  actions: { flexDirection: 'row', gap: spacing.xs },
});
