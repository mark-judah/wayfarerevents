import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Spinner } from '@/src/core/ui/Spinner';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { dateOnly, formatDateShort, todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { createEvent } from '@/src/tenants/wayfarer/api/events-api';
import { fetchEnquiryList, type RawEnquiry } from '@/src/tenants/wayfarer/api/enquiries-api';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';

export function NewEventScreen() {
  const toast = useToast();
  const [enquiries, setEnquiries] = useState<RawEnquiry[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState<string | null>(null);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('');
  const [venue, setVenue] = useState('');
  const [contact, setContact] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [maxCasuals, setMaxCasuals] = useState('');
  const [maxDays, setMaxDays] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchEnquiryList({ limit: 100 })
      .then((page) => {
        if (!active) return;
        setEnquiries(page.data.filter((enquiry) => !enquiry.project));
        setEnquiriesLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setEnquiriesError(mapAxiosError(err).message);
        setEnquiriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const enquiryOptions = useMemo(
    () => [
      { value: '', label: 'No enquiry - create directly' },
      ...enquiries.map((enquiry) => ({
        value: enquiry.id,
        label: enquiry.title || enquiry.customerName || enquiry.customer || enquiry.id,
        sublabel: [
          enquiry.status,
          enquiry.eventDate ? formatDateShort(dateOnly(enquiry.eventDate)) : null,
          enquiry.customerName || enquiry.customer,
        ]
          .filter(Boolean)
          .join(' / '),
      })),
    ],
    [enquiries],
  );

  const selectEnquiry = (value: string) => {
    const next = value || null;
    setEnquiryId(next);
    if (!next) return;
    const enquiry = enquiries.find((item) => item.id === next);
    if (!enquiry) return;
    setProjectName((current) =>
      current.trim()
        ? current
        : enquiry.title || enquiry.customerName || enquiry.customer || '',
    );
    const eventDate = dateOnly(enquiry.eventDate);
    if (eventDate) {
      setStartDate(eventDate);
      setEndDate(eventDate);
    }
  };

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
      const created = await createEvent({
        projectName: projectName.trim(),
        venue: venue.trim(),
        contact: contact.trim(),
        contactPhone: contactPhone.trim(),
        maxCasuals: Number(maxCasuals) || 0,
        maxDays: Number(maxDays) || 0,
        startDate,
        endDate,
        enquiry: enquiryId,
      });
      await Promise.all([
        useEventsStore.getState().refresh(),
        usePortfolioStore.getState().refresh(),
        useEnquiriesStore.getState().refresh(),
      ]);
      toast.showSuccess(`${created.name} created.`);
      router.replace({ pathname: '/event/[id]', params: { id: created.id } });
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New event"
      back
      footer={
        <Button
          label="Create event"
          onPress={submit}
          loading={saving}
          disabled={!projectName.trim()}
        />
      }
    >
      <Text style={s.lead}>
        Create an open event project. You can start from an unlinked enquiry, or
        create the event directly.
      </Text>

      <Card title="From an enquiry">
        {enquiriesLoading ? (
          <Spinner label="Loading enquiries…" />
        ) : enquiriesError ? (
          <Text style={s.muted}>{enquiriesError} You can still create the event directly.</Text>
        ) : (
          <>
            <Dropdown
              label="Enquiry"
              value={enquiryId ?? ''}
              options={enquiryOptions}
              placeholder="No enquiry"
              onChange={selectEnquiry}
            />
            <Text style={s.muted}>
              {enquiries.length === 0
                ? 'No unlinked enquiries are available.'
                : 'Selecting an enquiry fills the event name and date when they are blank.'}
            </Text>
          </>
        )}
      </Card>

      <Card title="Event details">
        <Input
          label="Event name"
          value={projectName}
          onChangeText={(value) => {
            setProjectName(value);
            if (error) setError(null);
          }}
          placeholder="e.g. Acme year-end party"
          autoCapitalize="words"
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

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        The event is created with Open status and linked back to the selected
        enquiry. Crew and claims can be added afterwards.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
  muted: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
});
