import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Toggle } from '@/src/core/ui/Toggle';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { listItems, saveItem } from '@/src/tenants/wayfarer/api/costs-api';

const ITEM_GROUPS = [
  { value: 'Services', label: 'Services' },
  { value: 'Products', label: 'Products' },
  { value: 'Event Purchases', label: 'Event Purchases' },
  { value: 'Consumable', label: 'Consumable' },
  { value: 'Raw Material', label: 'Raw Material' },
];

export function NewItemScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id ? params.id : '';
  const editing = id !== '';
  const toast = useToast();

  const [itemCode, setItemCode] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState('Services');
  const [uom, setUom] = useState('Nos');
  const [rate, setRate] = useState('');
  const [description, setDescription] = useState('');
  const [isSales, setIsSales] = useState(true);
  const [isPurchase, setIsPurchase] = useState(true);
  const [isStock, setIsStock] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    listItems('', { code: id })
      .then((data) => {
        if (!active) return;
        const found = data.find((item) => item.id === id) ?? data[0];
        if (found) {
          setItemCode(found.itemCode);
          setName(found.name);
          setGroup(found.itemGroup ?? 'Services');
          setUom(found.uom ?? 'Nos');
          setRate(found.standardRate > 0 ? String(found.standardRate) : '');
          setIsSales(found.isSalesItem);
          setIsPurchase(found.isPurchaseItem);
          setIsStock(found.isStockItem);
        } else {
          setLoadError('Item not found.');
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
  }, [id]);

  const groupOptions = useMemo(() => {
    if (ITEM_GROUPS.some((option) => option.value === group)) return ITEM_GROUPS;
    return [{ value: group, label: group }, ...ITEM_GROUPS];
  }, [group]);

  const submit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Enter the item name.');
      return;
    }
    const rateValue = rate.trim() === '' ? 0 : Number(rate);
    if (!Number.isFinite(rateValue) || rateValue < 0) {
      setError('Enter a valid standard selling rate (zero or more).');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveItem({
        itemCode: editing ? id : itemCode.trim() || name.trim(),
        itemName: name.trim(),
        itemGroup: group,
        stockUom: uom.trim() || 'Nos',
        standardRate: rateValue,
        isStockItem: isStock,
        isSalesItem: isSales,
        isPurchaseItem: isPurchase,
        description: description.trim(),
      });
      toast.showSuccess(`Item ${saved.itemCode} saved.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={editing ? 'Edit item' : 'New item'}
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Save item" onPress={() => void submit()} loading={saving} />}
    >
      <Card>
        {!editing ? (
          <Input
            label="Item code (optional)"
            value={itemCode}
            onChangeText={(value) => {
              setItemCode(value);
              if (error) setError(null);
            }}
            placeholder="Defaults to the item name"
            autoCapitalize="characters"
          />
        ) : (
          <Text style={s.codeLine}>Item code: {itemCode}</Text>
        )}
        <Input
          label="Item name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="e.g. Tent hire per day"
          autoCapitalize="words"
        />
        <Dropdown
          label="Item group"
          value={group}
          options={groupOptions}
          searchable={false}
          onChange={setGroup}
        />
        <View style={s.row}>
          <View style={s.rowHalf}>
            <Input label="Unit of measure" value={uom} onChangeText={setUom} placeholder="Nos" />
          </View>
          <View style={s.rowHalf}>
            <Input
              label="Selling rate (KES)"
              value={rate}
              onChangeText={setRate}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>
        </View>
        <Input
          label="Description (optional)"
          value={description}
          onChangeText={setDescription}
          placeholder="What the item or service covers"
          multiline
          style={s.multiline}
        />
      </Card>
      <Card title="Use this item for">
        <View style={s.switchRow}>
          <Text style={s.switchLabel}>Sales (quotations, orders, invoices)</Text>
          <Toggle value={isSales} onValueChange={setIsSales} />
        </View>
        <View style={s.switchRow}>
          <Text style={s.switchLabel}>Purchases (purchase orders)</Text>
          <Toggle value={isPurchase} onValueChange={setIsPurchase} />
        </View>
        <View style={s.switchRow}>
          <Text style={s.switchLabel}>Track stock quantity</Text>
          <Toggle value={isStock} onValueChange={setIsStock} />
        </View>
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  codeLine: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: spacing.md,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  rowHalf: { flex: 1 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 6,
  },
  switchLabel: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.text,
  },
});
