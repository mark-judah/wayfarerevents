import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  listCustomers,
  listItems,
  type CatalogItem,
  type Customer,
} from '@/src/tenants/wayfarer/api/costs-api';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { createSalesInvoice } from '@/src/tenants/wayfarer/api/sales-api';
import {
  newSalesLine,
  SalesLinesEditor,
  salesLinesToInputs,
  type SalesLineRow,
} from './SalesLinesEditor';

export function NewSalesInvoiceScreen() {
  const params = useLocalSearchParams<{ customer?: string }>();
  const presetCustomer = typeof params.customer === 'string' && params.customer ? params.customer : null;
  const toast = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [events, setEvents] = useState<{ value: string; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState<string | null>(presetCustomer);
  const [eventId, setEventId] = useState('');
  const [postingDate, setPostingDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState(todayISO());
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<SalesLineRow[]>([newSalesLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      listCustomers(),
      listItems('', { salesOnly: true }),
      fetchEventList({ status: 'All', limit: 200 }).catch(() => null),
    ])
      .then((result) => {
        if (!active) return;
        setCustomers(result[0].filter((customer) => !customer.disabled));
        setItems(result[1]);
        if (result[2]) {
          setEvents(
            result[2].data.map((event) => ({
              value: event.id,
              label: event.name ?? event.id,
            })),
          );
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(mapAxiosError(err).message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const customerOptions = useMemo(
    () =>
      customers.map((customer) => ({
        value: customer.id,
        label: customer.name,
        sublabel: [customer.customerType, customer.phone].filter(Boolean).join(' · ') || undefined,
      })),
    [customers],
  );
  const eventOptions = useMemo(
    () => [{ value: '', label: 'No event (not linked)' }, ...events],
    [events],
  );

  const submit = async () => {
    setError(null);
    if (!customerId) {
      setError('Choose the customer.');
      return;
    }
    const payloadItems = salesLinesToInputs(lines);
    if (payloadItems.length === 0) {
      setError('Add at least one item.');
      return;
    }
    if (payloadItems.some((line) => !Number.isFinite(line.qty) || line.qty <= 0)) {
      setError('Each line needs a quantity greater than zero.');
      return;
    }
    if (payloadItems.some((line) => line.rate != null && (!Number.isFinite(line.rate) || line.rate < 0))) {
      setError('Each rate must be zero or more.');
      return;
    }
    setSaving(true);
    try {
      const invoice = await createSalesInvoice({
        customer: customerId,
        project: eventId || null,
        postingDate,
        dueDate,
        remarks: remarks.trim(),
        items: payloadItems,
      });
      toast.showSuccess(`Invoice ${invoice.id} created · ${invoice.status}.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New sales invoice"
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Create invoice" onPress={() => void submit()} loading={saving} />}
    >
      <Text style={s.lead}>
        Invoice a customer directly. Stock is not moved by the invoice (equipment stock
        moves are handled separately); leave the rate blank to use the standard selling price.
      </Text>
      <Card title="Customer and dates">
        <Dropdown
          label="Customer"
          value={customerId}
          options={customerOptions}
          placeholder="Choose a customer"
          onChange={(value) => {
            setCustomerId(value);
            if (error) setError(null);
          }}
        />
        <Dropdown
          label="Event (optional)"
          value={eventId}
          options={eventOptions}
          searchable={false}
          onChange={setEventId}
        />
        <DateSelector label="Invoice date" value={postingDate} onChange={setPostingDate} />
        <DateSelector label="Due date" value={dueDate} onChange={setDueDate} />
        <Input
          label="Notes (optional)"
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Notes shown on the invoice"
          multiline
          style={s.multiline}
        />
      </Card>
      <Card title="Items">
        <SalesLinesEditor lines={lines} items={items} onChange={setLines} />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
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
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
