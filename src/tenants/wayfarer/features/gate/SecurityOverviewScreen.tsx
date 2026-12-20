import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Button } from '@/src/core/ui/Button';
import { Dialog, DialogList, DialogRow } from '@/src/core/ui/Dialog';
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
  const [selected, setSelected] = useState<GateLogEntry | null>(null);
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
      <LinearGradient
        colors={['#284C1C', '#224117', '#1B3810']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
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
            style={({ pressed }) => [s.heroAction, pressed ? { opacity: 0.85 } : null]}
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
            style={({ pressed }) => [s.heroAction, pressed ? { opacity: 0.85 } : null]}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.ink} />
            <Text style={s.heroActionText}>Gate log</Text>
          </Pressable>
        </View>
      </LinearGradient>

      {error && items.length > 0 ? <Text style={s.inlineError}>{error}</Text> : null}

      <Text style={s.sectionTitle}>On site ({onSite.length})</Text>
      <View style={s.card}>
        {onSite.length === 0 ? (
          <Text style={s.emptyText}>No one is on site right now.</Text>
        ) : (
          onSite.slice(0, 5).map((entry, index) => (
            <Pressable
              key={entry.id}
              onPress={() => setSelected(entry)}
              accessibilityRole="button"
              accessibilityLabel={`Gate entry details for ${entry.personName}`}
              style={({ pressed }) => [s.row, index > 0 ? s.divider : null, pressed ? { opacity: 0.75 } : null]}
            >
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
            </Pressable>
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
            <Pressable
              key={entry.id}
              onPress={() => setSelected(entry)}
              accessibilityRole="button"
              accessibilityLabel={`Gate entry details for ${entry.personName}`}
              style={({ pressed }) => [s.row, index > 0 ? s.divider : null, pressed ? { opacity: 0.75 } : null]}
            >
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
            </Pressable>
          ))
        )}
      </View>

      <Dialog
        visible={!!selected}
        onClose={() => setSelected(null)}
        closeButton
        align="left"
        title={selected?.personName ?? 'Gate entry'}
        subtitle={selected ? `${selected.personType} · ${formatDateTime(selected.gateTime)}` : undefined}
        actions={<Button label="Close" size="sm" variant="outline" onPress={() => setSelected(null)} />}
      >
        {selected ? (
          <DialogList>
            <DialogRow
              label="State"
              value={
                selected.direction === 'In' && !selected.checkedOut
                  ? 'On site'
                  : selected.direction === 'In'
                    ? 'Checked out'
                    : 'Out'
              }
            />
            <DialogRow label="Direction" value={selected.direction} />
            <DialogRow label="Person type" value={selected.personType} />
            <DialogRow label="Person" value={selected.personName || undefined} />
            <DialogRow label="Company" value={selected.company ?? undefined} />
            <DialogRow label="Phone" value={selected.phone ?? undefined} />
            <DialogRow
              label="ID"
              value={[selected.idType, selected.idNumber].filter(Boolean).join(' ') || undefined}
            />
            <DialogRow label="Visitor" value={selected.visitor ?? undefined} />
            <DialogRow
              label="Employee"
              value={[selected.employeeName, selected.employee].filter(Boolean).join(' · ') || undefined}
            />
            <DialogRow label="Visit purpose" value={selected.visitPurpose ?? undefined} />
            <DialogRow label="Purpose" value={selected.purpose ?? undefined} />
            <DialogRow
              label="Supplier"
              value={[selected.supplierName, selected.supplier].filter(Boolean).join(' · ') || undefined}
            />
            <DialogRow label="Service" value={selected.contractorService ?? undefined} />
            <DialogRow label="Supplier activity" value={selected.supplierActivity ?? undefined} />
            <DialogRow label="Payment mode" value={selected.paymentMode ?? undefined} />
            <DialogRow label="Purchase order" value={selected.purchaseOrder ?? undefined} />
            <DialogRow
              label="Delivery note"
              value={
                [selected.deliveryNote, selected.deliveryNoteName].filter(Boolean).join(' · ') ||
                undefined
              }
            />
            <DialogRow
              label="Goods confirmed"
              value={
                selected.deliveryNote
                  ? selected.deliveryGoodsConfirmed
                    ? 'Confirmed at gate'
                    : 'Not confirmed'
                  : undefined
              }
            />
            <DialogRow
              label="Event"
              value={selected.projectName ?? selected.project ?? undefined}
            />
            <DialogRow label="Driver" value={selected.driverName ?? undefined} />
            <DialogRow
              label="Vehicle"
              value={
                [
                  selected.vehicleType,
                  selected.vehicleRegistration ?? selected.vehicleNo ?? selected.vehicle,
                ]
                  .filter(Boolean)
                  .join(' · ') || undefined
              }
            />
            <DialogRow label="Destination" value={selected.destination ?? undefined} />
            <DialogRow label="Mileage" value={selected.mileage > 0 ? `${selected.mileage} km` : undefined} />
            <DialogRow
              label="Tools declared"
              value={
                selected.tools && selected.tools.length > 0
                  ? selected.tools
                      .map(
                        (tool) =>
                          `${tool.name} × ${tool.quantity}${tool.returned ? ' (returned)' : ''}`,
                      )
                      .join(', ')
                  : undefined
              }
            />
            <DialogRow label="Items" value={selected.items ?? undefined} />
            <DialogRow label="Notes" value={selected.notes ?? undefined} />
            <DialogRow label="Security officer" value={selected.securityOfficer ?? undefined} />
            <DialogRow label="Duplicate flag" value={selected.duplicateFlag ?? undefined} />
          </DialogList>
        ) : null}
      </Dialog>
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
    borderRadius: borderRadius.xl,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginBottom: spacing.md,
  },
  heroLabel: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.86)' },
  heroValue: {
    fontFamily: fontFamily.extraBold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.9,
    color: COLORS.heroText,
    marginTop: 4,
  },
  heroSub: { fontFamily: fontFamily.semiBold, fontSize: 13, lineHeight: 18, color: COLORS.lime, marginTop: 4 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  heroAction: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: COLORS.lime,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroActionText: { fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 18, color: COLORS.text },
  inlineError: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.error,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 17,
    lineHeight: 22,
    color: COLORS.text,
    marginBottom: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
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
  rowTitle: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22, color: COLORS.text },
  rowMeta: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary, marginTop: 2 },
  rowTools: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: COLORS.forest, marginTop: 2 },
  time: { fontFamily: fontFamily.mono, fontSize: 12, lineHeight: 16, color: COLORS.textSecondary, textAlign: 'right' },
  emptyText: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, paddingVertical: 12 },
});
