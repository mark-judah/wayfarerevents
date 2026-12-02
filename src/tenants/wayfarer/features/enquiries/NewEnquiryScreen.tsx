import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { createEnquiry } from '@/src/tenants/wayfarer/api/enquiries-api';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';

const EVENT_TYPES = [
  { value: 'Wedding and reception', label: 'Wedding and reception' },
  { value: 'Corporate event or conference', label: 'Corporate event or conference' },
  { value: 'Private celebration', label: 'Private celebration' },
  { value: 'Gala or fundraiser', label: 'Gala or fundraiser' },
  { value: 'Launch or cocktail', label: 'Launch or cocktail' },
  { value: 'Intimate gathering', label: 'Intimate gathering' },
];

export function NewEnquiryScreen() {
  const toast = useToast();
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [eventType, setEventType] = useState<string | null>(null);
  const [guests, setGuests] = useState('');
  const [eventDate, setEventDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        <Dropdown
          label="Event type"
          value={eventType}
          options={EVENT_TYPES}
          placeholder="Optional"
          searchable={false}
          onChange={setEventType}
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
