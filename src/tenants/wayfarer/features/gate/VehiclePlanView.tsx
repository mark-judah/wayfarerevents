import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dialog } from '@/src/core/ui/Dialog';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Input } from '@/src/core/ui/Input';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { formatDateLong, todayISO } from '@/src/core/date';
import { COLORS, borderRadius, fontFamily, spacing } from '@/src/core/theme';
import {
  canCreateEvents,
  resolveRole,
} from '@/src/tenants/wayfarer/navigation';
import {
  fetchVehiclePlans,
  saveVehiclePlan,
  type GateLinkOption,
  type VehiclePlanDay,
} from '@/src/tenants/wayfarer/api/gate-api';
import { StatusChip } from '../shared/StatusChip';
import { LinkField } from './LinkField';
import { OptionField } from './OptionField';

export function VehiclePlanView() {
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const canPlan = canCreateEvents(role) || role === 'securitySupervisor';
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [data, setData] = useState<VehiclePlanDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [vehicle, setVehicle] = useState<GateLinkOption | null>(null);
  const [project, setProject] = useState<GateLinkOption | null>(null);
  const [driverName, setDriverName] = useState('');
  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(
    async (date: string) => {
      setError(null);
      try {
        const result = await fetchVehiclePlans(date);
        setData(result);
      } catch (err) {
        setError(mapAxiosError(err).message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void load(selectedDate);
    }, [load, selectedDate]),
  );

  const openDialog = () => {
    setVehicle(null);
    setProject(null);
    setDriverName('');
    setDestination('');
    setPurpose('');
    setNotes('');
    setFormError(null);
    setDialogOpen(true);
  };

  const submit = async () => {
    if (!vehicle) {
      setFormError('Choose the vehicle.');
      return;
    }
    if (!driverName.trim() && !destination.trim() && !purpose.trim()) {
      setFormError('Add a driver, destination or purpose for this plan.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await saveVehiclePlan({
        vehicle: vehicle.id,
        project: project?.id ?? null,
        planDate: selectedDate,
        driverName: driverName.trim(),
        destination: destination.trim(),
        purpose: purpose.trim(),
        notes: notes.trim(),
      });
      toast.showSuccess('Vehicle plan saved. The gate can now see it.');
      setDialogOpen(false);
      await load(selectedDate);
    } catch (err) {
      setFormError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingHorizontal: spacing.gutter, paddingBottom: 120 }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            try {
              await load(selectedDate);
            } finally {
              setRefreshing(false);
            }
          }}
          tintColor={COLORS.primary}
          colors={[COLORS.primary]}
        />
      }
    >
      <DateSelector
        label="Plan date"
        value={selectedDate}
        onChange={setSelectedDate}
        maxDate={null}
        compact
      />
      {canPlan ? (
        <Button
          label="Plan a vehicle"
          iconLeft="add"
          size="sm"
          onPress={openDialog}
          style={s.planButton}
        />
      ) : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading && !data ? <SkeletonRows count={3} /> : null}
      {!loading && data && data.plans.length === 0 ? (
        <EmptyState
          icon="car-outline"
          title="No vehicle plans"
          body={
            canPlan
              ? `Plan a work vehicle for ${formatDateLong(selectedDate)}. Security will see it at the gate.`
              : `No work vehicles are planned for ${formatDateLong(selectedDate)}.`
          }
        />
      ) : null}
      {data?.plans.map((plan) => (
        <View key={plan.id} style={s.card}>
          <View style={s.topRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.plate} numberOfLines={1}>{plan.plate}</Text>
              <Text style={s.meta} numberOfLines={1}>
                {[plan.vehicleType, plan.projectName].filter(Boolean).join(' · ') || 'Work vehicle'}
              </Text>
            </View>
            <StatusChip
              label={plan.status}
              tone={plan.status === 'Completed' ? 'success' : 'info'}
              dot={false}
            />
          </View>
          <View style={s.strip}>
            {plan.driverName ? (
              <Detail label="Driver" value={plan.driverName} />
            ) : null}
            {plan.destination ? (
              <Detail label="Destination" value={plan.destination} />
            ) : null}
            {plan.purpose ? (
              <Detail label="Purpose" value={plan.purpose} />
            ) : null}
            {plan.notes ? <Detail label="Notes" value={plan.notes} /> : null}
          </View>
        </View>
      ))}

      <Dialog
        visible={dialogOpen}
        onClose={() => {
          if (!saving) setDialogOpen(false);
        }}
        title="Plan a work vehicle"
        subtitle={`Visible to the gate for ${formatDateLong(selectedDate)}.`}
        busy={saving}
        actions={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              size="sm"
              disabled={saving}
              onPress={() => setDialogOpen(false)}
            />
            <Button label="Save plan" size="sm" loading={saving} onPress={() => void submit()} />
          </>
        }
      >
        <LinkField
          label="Vehicle"
          doctype="Vehicle"
          value={vehicle}
          onChange={setVehicle}
          placeholder="Search by number plate"
        />
        <LinkField
          label="Event / project (optional)"
          doctype="Project"
          value={project}
          onChange={setProject}
          placeholder="Link to an event"
        />
        <Input
          label="Driver"
          value={driverName}
          onChangeText={setDriverName}
          placeholder="Driver name"
          autoCapitalize="words"
        />
        <Input
          label="Destination"
          value={destination}
          onChangeText={setDestination}
          placeholder="Where is the vehicle going?"
          autoCapitalize="words"
        />
        <OptionField
          kind="vehicle_purpose"
          label="Purpose"
          value={purpose || null}
          options={data?.purposes ?? []}
          onChange={setPurpose}
          onCreated={(value) => {
            setData((current) =>
              current
                ? { ...current, purposes: [...new Set([...current.purposes, value])] }
                : current,
            );
          }}
        />
        <Input
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Optional notes for security"
          multiline
        />
        {formError ? <Alert tone="danger">{formError}</Alert> : null}
      </Dialog>
    </ScrollView>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  planButton: { alignSelf: 'flex-start', marginBottom: spacing.md },
  card: {
    backgroundColor: COLORS.soft,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  plate: { fontFamily: fontFamily.monoBold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  meta: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, marginTop: 2 },
  strip: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 6,
  },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  detailLabel: { width: 84, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16, color: COLORS.textMuted },
  detailValue: { flex: 1, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, color: COLORS.ink },
});
