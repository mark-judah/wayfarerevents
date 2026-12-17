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
import { FilterPills } from '@/src/core/ui/FilterPills';
import { SearchField } from '@/src/core/ui/SearchField';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { dateOnly, formatDateShort } from '@/src/core/date';
import { useAuthStore } from '@/src/core/auth/store';
import { borderRadius, COLORS, fontFamily, spacing } from '@/src/core/theme';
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
  const secondary = [contact.detail, contact.subdetail].filter(Boolean).join(' · ');
  return (
    <View style={s.row}>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initials(contact.name)}</Text>
      </View>
      <View style={s.body}>
        <Text style={s.name} numberOfLines={1}>{contact.name}</Text>
        <Text style={s.detail} numberOfLines={1}>
          {secondary || 'Contact'}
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
          <Pressable
            onPress={() => dial(contact.phone, 'tel')}
            accessibilityRole="button"
            accessibilityLabel={`Call ${contact.name}`}
            style={({ pressed }) => [s.callBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="call-outline" size={20} color={COLORS.forest} />
          </Pressable>
          <Pressable
            onPress={() => dial(contact.phone, 'sms')}
            accessibilityRole="button"
            accessibilityLabel={`Message ${contact.name}`}
            style={({ pressed }) => [s.chatBtn, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="chatbubble-outline" size={20} color={COLORS.ink} />
          </Pressable>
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
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, company, phone…"
        />
        <FilterPills
          value={category}
          options={CATEGORIES.map((item) => ({ value: item.value, label: item.label }))}
          onChange={(next) => {
            setQuery('');
            void load(next);
          }}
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
            <SkeletonRows count={5} />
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
  controls: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  list: { flex: 1 },
  listContent: { paddingHorizontal: spacing.gutter, paddingBottom: 120 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginBottom: 12,
    borderRadius: borderRadius.xl,
    backgroundColor: COLORS.soft,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: COLORS.spring,
  },
  body: { flex: 1, minWidth: 0 },
  name: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  detail: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  contactLine: {
    fontFamily: fontFamily.mono,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  lastSeen: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  actions: { flexDirection: 'row', gap: 6 },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
