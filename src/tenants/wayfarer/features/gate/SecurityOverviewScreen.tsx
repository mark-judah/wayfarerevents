import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { formatDateTime } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import { fetchGateLogs, type GateLogEntry } from '@/src/tenants/wayfarer/api/gate-api';
import { mapAxiosError } from '@/src/core/api/client';
import { StatusChip } from '../shared/StatusChip';

function entryMeta(entry: GateLogEntry): string {
  const vehicle = entry.vehicleRegistration ?? entry.vehicleNo ?? entry.vehicle;
  return [entry.personType, entry.company, vehicle].filter(Boolean).join(' · ');
}

export function SecurityOverviewScreen({
  embedded = false,
  onOpenGate,
}: {
  embedded?: boolean;
  onOpenGate?: () => void;
} = {}) {
  const [items, setItems] = useState<GateLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await fetchGateLogs({ direction: 'All', q: '', limit: 200 });
      setItems(page.data);
      setError(null);
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onSite = useMemo(
    () => items.filter((entry) => entry.direction === 'In' && !entry.checkedOut),
    [items],
  );
  const vehicles = useMemo(
    () =>
      onSite.filter((entry) => entry.vehicleRegistration ?? entry.vehicleNo ?? entry.vehicle).length,
    [onSite],
  );
  const tools = useMemo(
    () => onSite.reduce((sum, entry) => sum + (entry.tools?.length ?? 0), 0),
    [onSite],
  );
  const recent = items.slice(0, 6);

  const body = (
    <>
      <View style={s.hero}>
        <Text style={s.heroLabel}>On site right now</Text>
        <Text style={s.heroValue}>{onSite.length}</Text>
        <Text style={s.heroSub}>
          {vehicles} {vehicles === 1 ? 'vehicle' : 'vehicles'} · {tools}{' '}
          {tools === 1 ? 'tool' : 'tools'} declared
        </Text>
        <View style={s.heroActions}>
          <Pressable
            onPress={() => router.push('/gate/new')}
            accessibilityRole="button"
            style={({ pressed }) => [s.heroAction, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="add-circle-outline" size={18} color={COLORS.forest} />
            <Text style={s.heroActionText}>New entry</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (onOpenGate) onOpenGate();
              else router.push('/security');
            }}
            accessibilityRole="button"
            style={({ pressed }) => [s.heroAction, pressed ? { opacity: 0.85, transform: [{ scale: 0.97 }] } : null]}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.ink} />
            <Text style={s.heroActionText}>Gate log</Text>
          </Pressable>
        </View>
      </View>

      {error && items.length > 0 ? <Text style={s.inlineError}>{error}</Text> : null}

      <Text style={s.sectionTitle}>On site ({onSite.length})</Text>
      <View style={s.card}>
        {onSite.length === 0 ? (
          <Text style={s.emptyText}>No one is on site right now.</Text>
        ) : (
          onSite.slice(0, 5).map((entry, index) => (
            <View key={entry.id} style={[s.row, index > 0 ? s.divider : null]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.rowTitle} numberOfLines={1}>{entry.personName}</Text>
                <Text style={s.rowMeta} numberOfLines={1}>
                  {entryMeta(entry) || entry.personName}
                </Text>
                {entry.tools && entry.tools.length > 0 ? (
                  <Text style={s.rowTools} numberOfLines={1}>
                    Tools: {entry.tools.map((tool) => `${tool.name} × ${tool.quantity}`).join(', ')}
                  </Text>
                ) : null}
              </View>
              <Text style={s.time}>{formatDateTime(entry.gateTime)}</Text>
            </View>
          ))
        )}
      </View>

      <Text style={s.sectionTitle}>Recent activity</Text>
      <View style={s.card}>
        {recent.length === 0 ? (
          <EmptyState
            icon="shield-checkmark-outline"
            title="No gate activity"
            body="Visitors, suppliers and vehicles recorded at the gate will appear here."
          />
        ) : (
          recent.map((entry, index) => (
            <View key={entry.id} style={[s.row, index > 0 ? s.divider : null]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.rowTitle} numberOfLines={1}>{entry.personName}</Text>
                <Text style={s.rowMeta} numberOfLines={1}>
                  {[entryMeta(entry), formatDateTime(entry.gateTime)].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <StatusChip
                label={entry.direction === 'In' && !entry.checkedOut ? 'On site' : 'Out'}
                tone={entry.direction === 'In' && !entry.checkedOut ? 'success' : 'open'}
                dot={entry.direction === 'In' && !entry.checkedOut}
              />
            </View>
          ))
        )}
      </View>
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={load}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {error && items.length === 0 ? (
          <View style={{ paddingTop: 12 }}>
            <Text style={s.inlineError}>{error}</Text>
          </View>
        ) : (
          body
        )}
      </ScrollView>
    );
  }

  return (
    <Screen
      title="Overview"
      subtitle="Gate activity at a glance"
      loading={loading && items.length === 0}
      error={items.length === 0 ? error : null}
      onRetry={() => void load()}
      onRefresh={load}
    >
      {body}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    backgroundColor: COLORS.ink,
    borderRadius: borderRadius.xl,
    padding: 20,
    marginBottom: spacing.md,
  },
  heroLabel: { fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16, color: COLORS.heroMuted },
  heroValue: {
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.5,
    color: COLORS.heroText,
    marginTop: 6,
  },
  heroSub: { fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16, color: COLORS.spring, marginTop: 4 },
  heroActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  heroAction: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: borderRadius.full,
    backgroundColor: COLORS.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroActionText: { fontFamily: fontFamily.bold, fontSize: 12, lineHeight: 16, color: COLORS.ink },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.error,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.ink,
    marginBottom: 10,
  },
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  rowTitle: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  rowMeta: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary, marginTop: 2 },
  rowTools: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: COLORS.forest, marginTop: 2 },
  time: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary, textAlign: 'right' },
  emptyText: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, paddingVertical: 12 },
});
