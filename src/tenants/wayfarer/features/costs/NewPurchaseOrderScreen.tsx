import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
  createPurchaseOrder,
  listCostCenters,
  listSuppliers,
  type CostCenter,
  type Supplier,
} from '@/src/tenants/wayfarer/api/costs-api';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';

type LineRow = { id: string; description: string; qty: string; rate: string };

function newLine(): LineRow {
  return {
    id: `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    description: '',
    qty: '1',
    rate: '',
  };
}

export function NewPurchaseOrderScreen() {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [events, setEvents] = useState<{ value: string; label: string }[]>([]);
  const [centres, setCentres] = useState<CostCenter[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState<string | null>(null);
  const [eventId, setEventId] = useState('');
  const [costCenter, setCostCenter] = useState('');
  const [txnDate, setTxnDate] = useState(todayISO());
  const [expectedDate, setExpectedDate] = useState(todayISO());
  const [remarks, setRemarks] = useState('');
  const [lines, setLines] = useState<LineRow[]>([newLine()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    try {
      const data = await listSuppliers();
      setSuppliers(data.filter((item) => !item.disabled));
    } catch (err) {
      setLoadError(mapAxiosError(err).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSuppliers();
    }, [loadSuppliers]),
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchEventList({ status: 'All', limit: 200 }).catch(() => null),
      listCostCenters({ group: 'leaf' }).catch(() => []),
    ]).then((result) => {
      if (!active) return;
      const eventPage = result[0];
      const centreList = result[1];
      if (eventPage) {
        setEvents(
          eventPage.data.map((event) => ({
            value: event.id,
            label: event.name ?? event.id,
          })),
        );
      }
      setCentres(centreList as CostCenter[]);
    });
    return () => {
      active = false;
    };
  }, []);

  const supplierOptions = useMemo(
    () =>
      suppliers.map((supplier) => ({
        value: supplier.id,
        label: supplier.name,
        sublabel: [supplier.supplierGroup, supplier.phone].filter(Boolean).join(' · ') || undefined,
      })),
    [suppliers],
  );
  const eventOptions = useMemo(
    () => [{ value: '', label: 'Miscellaneous purchase (no event)' }, ...events],
    [events],
  );
  const centreOptions = useMemo(
    () => [
      { value: '', label: 'No cost centre' },
      ...centres.map((centre) => ({ value: centre.fullName, label: centre.fullName })),
    ],
    [centres],
  );

  const updateLine = (id: string, patch: Partial<LineRow>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const total = lines.reduce((sum, line) => {
    const qty = Number(line.qty);
    const rate = Number(line.rate);
    return sum + (Number.isFinite(qty) && Number.isFinite(rate) ? qty * rate : 0);
  }, 0);

  const submit = async () => {
    setError(null);
    if (!supplierId) {
      setError('Choose a supplier.');
      return;
    }
    const cleaned = lines
      .filter((line) => line.description.trim())
      .map((line) => {
        const qty = Number(line.qty || '1');
        const rate = Number(line.rate || '0');
        return { description: line.description.trim(), qty, rate };
      });
    if (cleaned.length === 0) {
      setError('Add at least one line with a description.');
      return;
    }
    if (cleaned.some((line) => !Number.isFinite(line.qty) || line.qty <= 0)) {
      setError('Each line needs a quantity greater than zero.');
      return;
    }
    if (cleaned.some((line) => !Number.isFinite(line.rate) || line.rate < 0)) {
      setError('Each line needs a valid rate.');
      return;
    }
    setSaving(true);
    try {
      const po = await createPurchaseOrder({
        supplier: supplierId,
        project: eventId || null,
        costCenter: costCenter || null,
        transactionDate: txnDate,
        expectedDate,
        remarks: remarks.trim(),
        items: cleaned,
      });
      toast.showSuccess(`Purchase order ${po.id} created.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New purchase order"
      back
      footer={<Button label="Create purchase order" onPress={() => void submit()} loading={saving} />}
    >
      <Text style={s.lead}>
        Raise a purchase order for an event or a miscellaneous purchase. Outsourced items and
        services can be typed as free-text lines.
      </Text>

      {loadError ? <Alert tone="warn">{loadError}</Alert> : null}

      <Card title="Supplier and event">
        <Dropdown
          label="Supplier"
          value={supplierId}
          options={supplierOptions}
          placeholder="Choose a supplier"
          onChange={(value) => {
            setSupplierId(value);
            if (error) setError(null);
          }}
        />
        <Button
          label="Add a new supplier"
          size="sm"
          variant="outline"
          iconLeft="add"
          onPress={() => router.push('/supplier/new')}
          style={s.inlineButton}
        />
        <Dropdown
          label="Event (optional)"
          value={eventId}
          options={eventOptions}
          searchable={false}
          onChange={setEventId}
        />
        <Dropdown
          label="Cost centre (optional)"
          value={costCenter}
          options={centreOptions}
          placeholder="No cost centre"
          onChange={setCostCenter}
        />
        <DateSelector label="Order date" value={txnDate} onChange={setTxnDate} />
        <DateSelector label="Expected date" value={expectedDate} onChange={setExpectedDate} />
        <Input
          label="Notes (optional)"
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Delivery instructions or other notes"
          multiline
          style={s.multiline}
        />
      </Card>

      <Card title="Items / services">
        {lines.map((line, index) => (
          <View key={line.id} style={s.lineBlock}>
            <View style={s.lineHead}>
              <Text style={s.lineTitle}>Line {index + 1}</Text>
              {lines.length > 1 ? (
                <Pressable
                  onPress={() => setLines((current) => current.filter((row) => row.id !== line.id))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove line"
                >
                  <Ionicons name="close-circle-outline" size={22} color={COLORS.textSecondary} />
                </Pressable>
              ) : null}
            </View>
            <Input
              label="Description"
              value={line.description}
              onChangeText={(value) => updateLine(line.id, { description: value })}
              placeholder="e.g. Tents hire, transport, sound"
            />
            <View style={s.qtyRow}>
              <View style={s.qty}>
                <Input
                  label="Qty"
                  value={line.qty}
                  onChangeText={(value) => updateLine(line.id, { qty: value })}
                  keyboardType="decimal-pad"
                  placeholder="1"
                />
              </View>
              <View style={s.rate}>
                <Input
                  label="Rate (KES)"
                  value={line.rate}
                  onChangeText={(value) => updateLine(line.id, { rate: value })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                />
              </View>
            </View>
          </View>
        ))}
        <Button
          label="Add line"
          iconLeft="add"
          size="sm"
          variant="outline"
          onPress={() => setLines((current) => [...current, newLine()])}
          style={s.inlineButton}
        />
        <Text style={s.total}>Estimated total: KES {Math.round(total).toLocaleString()}</Text>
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
  inlineButton: { alignSelf: 'flex-start', marginBottom: spacing.md },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  lineBlock: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  lineHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  lineTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  qtyRow: { flexDirection: 'row', gap: spacing.sm },
  qty: { flex: 1 },
  rate: { flex: 1 },
  total: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.text,
    marginTop: spacing.xs,
  },
});
