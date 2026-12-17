import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Input } from '@/src/core/ui/Input';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, spacing } from '@/src/core/theme';
import type { CrewMember, EventInfo } from '@/src/tenants/wayfarer/lib/event-mappers';
import { updateEvent } from '@/src/tenants/wayfarer/api/events-api';
import { updateEventCrew } from '@/src/tenants/wayfarer/api/people-api';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';

function EditEventForm({ event, crew }: { event: EventInfo; crew: CrewMember[] }) {
  const toast = useToast();
  const [projectName, setProjectName] = useState(event.name);
  const [venue, setVenue] = useState(event.venue === '—' ? '' : event.venue);
  const [contact, setContact] = useState(event.contact ?? '');
  const [contactPhone, setContactPhone] = useState(event.contactPhone ?? '');
  const [maxCasuals, setMaxCasuals] = useState(String(event.maxCasuals || ''));
  const [maxDays, setMaxDays] = useState(String(event.maxDays || ''));
  const [startDate, setStartDate] = useState(event.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(event.endDate ?? event.startDate ?? todayISO());
  const currentLeader = crew.find((member) => member.isTeamLeader) ?? null;
  const [leaderId, setLeaderId] = useState<string | null>(currentLeader?.employee ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!projectName.trim()) {
      setError('Enter the event name.');
      return;
    }
    if (endDate < startDate) {
      setError('End date cannot be before the start date.');
      return;
    }
    if (Number(maxCasuals) < 0 || Number(maxDays) < 0) {
      setError('Maximum casuals and days cannot be negative.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const updated = await updateEvent({
        id: event.id,
        projectName: projectName.trim(),
        venue: venue.trim(),
        contact: contact.trim(),
        contactPhone: contactPhone.trim(),
        maxCasuals: Number(maxCasuals) || 0,
        maxDays: Number(maxDays) || 0,
        startDate,
        endDate,
      });
      if (leaderId && leaderId !== currentLeader?.employee) {
        await updateEventCrew({
          eventId: event.id,
          employeeId: leaderId,
          isTeamLeader: true,
        });
      }
      await Promise.all([
        useEventDetailStore.getState().refresh(),
        useEventsStore.getState().refresh(),
        usePortfolioStore.getState().refresh(),
      ]);
      toast.showSuccess(`${updated.name} updated.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Edit event"
      back
      footer={
        <Button
          label="Save changes"
          onPress={submit}
          loading={saving}
          disabled={!projectName.trim()}
        />
      }
    >
      <Text style={s.lead}>
        Update the event details, team leader or crew for this event.
      </Text>

      <Card title="Event details">
        <Input
          label="Event name"
          value={projectName}
          onChangeText={(value) => {
            setProjectName(value);
            if (error) setError(null);
          }}
        />
        <Input
          label="Event location"
          value={venue}
          onChangeText={setVenue}
          placeholder="Venue / location"
          autoCapitalize="words"
        />
        <Input
          label="Event contact"
          value={contact}
          onChangeText={setContact}
          placeholder="Contact name"
          autoCapitalize="words"
        />
        <Input
          label="Event contact phone"
          value={contactPhone}
          onChangeText={setContactPhone}
          placeholder="Phone number for calls"
          keyboardType="phone-pad"
        />
        <Input
          label="Max casuals"
          value={maxCasuals}
          onChangeText={setMaxCasuals}
          placeholder="0"
          keyboardType="number-pad"
        />
        <Input
          label="Max days"
          value={maxDays}
          onChangeText={setMaxDays}
          placeholder="0"
          keyboardType="number-pad"
        />
        <DateSelector
          label="Start date"
          value={startDate}
          onChange={setStartDate}
          maxDate={null}
        />
        <DateSelector label="End date" value={endDate} onChange={setEndDate} maxDate={null} />
      </Card>

      <Card title="Team & team leader">
        {crew.length === 0 ? (
          <Alert tone="info">
            No one is on this event team yet. Add crew first, then choose a team leader.
          </Alert>
        ) : (
          <Dropdown
            label="Team leader"
            value={leaderId}
            options={crew.map((member) => ({
              value: member.employee,
              label: member.name,
              sublabel: [member.role, member.employmentType].filter(Boolean).join(' · ') || undefined,
            }))}
            placeholder="Choose the team leader"
            onChange={(value) => {
              setLeaderId(value);
              if (error) setError(null);
            }}
          />
        )}
        <View style={s.teamActions}>
          <Button
            label="Assign crew"
            iconLeft="person-add-outline"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/crew/add', params: { event: event.id } })
            }
            style={s.teamAction}
          />
          <Button
            label="Team & attendance"
            iconLeft="people-outline"
            size="sm"
            variant="outline"
            onPress={() =>
              router.push({ pathname: '/team/[id]', params: { id: event.id } })
            }
            style={s.teamAction}
          />
        </View>
        {crew.length > 0 ? (
          <Text style={s.teamHint}>
            The team leader can register crew, add crew and mark attendance for this event.
            Their role, pay and shift can be set from Team &amp; attendance.
          </Text>
        ) : null}
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Screen>
  );
}

export function EditEventScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const detail = useEventDetailStore((s) => s.detail);
  const loading = useEventDetailStore((s) => s.loading);
  const error = useEventDetailStore((s) => s.error);
  const load = useEventDetailStore((s) => s.load);

  useEffect(() => {
    if (id && detail?.event.id !== id) load(id);
  }, [id, detail?.event.id, load]);

  if (!id) return <Screen title="Edit event" back error="No event was chosen." />;

  const event = detail?.event.id === id ? detail.event : null;
  if (!event) {
    return (
      <Screen
        title="Edit event"
        back
        loading={loading}
        error={error}
        onRetry={() => load(id)}
      >
        <Spinner />
      </Screen>
    );
  }
  return <EditEventForm key={event.id} event={event} crew={detail?.crew ?? []} />;
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  teamActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  teamAction: { flexGrow: 1 },
  teamHint: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.textMuted,
    marginTop: spacing.sm,
  },
});
