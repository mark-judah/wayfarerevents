import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { createEnquiry } from '@/src/tenants/wayfarer/api/enquiries-api';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import { fetchGateOptions } from '@/src/tenants/wayfarer/api/gate-api';
import { OptionField } from '../gate/OptionField';

export function NewEnquiryScreen() {
  const toast = useToast();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState<string | null>(null);
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [guests, setGuests] = useState('');
  const [eventDate, setEventDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchGateOptions()
      .then((data) => {
        if (active) setEventTypes(data.eventTypes);
      })
      .catch(() => {
        // The option picker still lets the user add a new event type.
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async () => {
    if (!customerName.trim()) {
      setError("Enter the customer's name.");
      return;
    }
    if (!phone.trim()) {
      setError("Enter the customer's phone number.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await createEnquiry({
        customerName: customerName.trim(),
        phone: phone.trim(),
        eventType: eventType ?? '',
        guests: Number(guests) > 0 ? Number(guests) : 0,
        eventDate,
      });
      await useEnquiriesStore.getState().refresh();
      toast.showSuccess(`Enquiry for ${created.name} created.`);
      router.replace({ pathname: '/enquiry/[id]', params: { id: created.id } });
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New enquiry"
      back
      footer={
        <Button
          label="Create enquiry"
          onPress={submit}
          loading={saving}
          disabled={!customerName.trim() || !phone.trim()}
        />
      }
    >
      <Text style={s.lead}>
        Capture a new customer enquiry. Cost lines and quoting stay in ERPNext.
      </Text>

      <Card title="Customer">
        <Input
          label="Customer name"
          value={customerName}
          onChangeText={(value) => {
            setCustomerName(value);
            if (error) setError(null);
          }}
          placeholder="Full name or company"
          autoCapitalize="words"
        />
        <Input
          label="Phone / WhatsApp"
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            if (error) setError(null);
          }}
          placeholder="Phone number"
          keyboardType="phone-pad"
        />
      </Card>

      <Card title="Event">
        <OptionField
          kind="event_type"
          label="Event type"
          value={eventType}
          options={eventTypes}
          onChange={setEventType}
          onCreated={(value) =>
            setEventTypes((current) => [...new Set([...current, value])])
          }
          searchable={false}
        />
        <Input
          label="Guests"
          value={guests}
          onChangeText={setGuests}
          placeholder="Optional"
          keyboardType="number-pad"
        />
        <DateSelector
          label="Event date"
          value={eventDate}
          onChange={setEventDate}
          maxDate={null}
        />
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        The enquiry is created with New status and can be quoted from the desk.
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
});
