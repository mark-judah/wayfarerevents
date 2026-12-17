import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import type { CatalogItem } from '@/src/tenants/wayfarer/api/costs-api';
import type { SalesLineInput } from '@/src/tenants/wayfarer/api/sales-api';
import { formatMoney } from '@/src/tenants/wayfarer/lib/format';

export type SalesLineRow = {
  id: string;
  itemCode: string;
  description: string;
  qty: string;
  rate: string;
};

export function newSalesLine(): SalesLineRow {
  return {
    id: `sline-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    itemCode: '',
    description: '',
    qty: '1',
    rate: '',
  };
}

export function salesLinesToInputs(lines: SalesLineRow[]): SalesLineInput[] {
  return lines
    .filter((line) => line.itemCode.trim() || line.description.trim())
    .map((line) => ({
      itemCode: line.itemCode.trim(),
      description: line.description.trim(),
      qty: Number(line.qty || '1'),
      rate: line.rate.trim() === '' ? undefined : Number(line.rate),
    }));
}

export function salesLinesTotal(lines: SalesLineRow[]): number {
  return lines.reduce((sum, line) => {
    const qty = Number(line.qty || '1');
    const rate = Number(line.rate || '0');
    return sum + (Number.isFinite(qty) && Number.isFinite(rate) ? qty * rate : 0);
  }, 0);
}

export function SalesLinesEditor({
  lines,
  items,
  onChange,
}: {
  lines: SalesLineRow[];
  items: CatalogItem[];
  onChange: (lines: SalesLineRow[]) => void;
}) {
  const itemOptions = useMemo(
    () =>
      items.map((item) => ({
        value: item.id,
        label: item.name,
        sublabel: [item.itemGroup, item.uom].filter(Boolean).join(' · ') || item.itemCode,
        corner: item.standardRate > 0 ? formatMoney(item.standardRate) : undefined,
      })),
    [items],
  );

  const updateLine = (id: string, patch: Partial<SalesLineRow>) => {
    onChange(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  return (
    <View>
      {lines.map((line, index) => (
        <View key={line.id} style={s.lineBlock}>
          <View style={s.lineHead}>
            <Text style={s.lineTitle}>Line {index + 1}</Text>
            {lines.length > 1 ? (
              <Pressable
                onPress={() => onChange(lines.filter((row) => row.id !== line.id))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Remove line"
              >
                <Ionicons name="close-circle-outline" size={22} color={COLORS.textSecondary} />
              </Pressable>
            ) : null}
          </View>
          <Dropdown
            label="Item"
            value={line.itemCode || null}
            options={itemOptions}
            placeholder="Choose an item"
            onChange={(value) => {
              const selected = items.find((item) => item.id === value);
              const patch: Partial<SalesLineRow> = { itemCode: value };
              if (selected && selected.standardRate > 0 && !line.rate.trim()) {
                patch.rate = String(selected.standardRate);
              }
              updateLine(line.id, patch);
            }}
          />
          <Input
            label="Description (optional)"
            value={line.description}
            onChangeText={(value) => updateLine(line.id, { description: value })}
            placeholder="Notes shown on the document"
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
        onPress={() => onChange([...lines, newSalesLine()])}
        style={s.addButton}
      />
      <Text style={s.total}>Estimated total: KES {Math.round(salesLinesTotal(lines)).toLocaleString()}</Text>
    </View>
  );
}

const s = StyleSheet.create({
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
  addButton: { alignSelf: 'flex-start', marginBottom: spacing.sm },
  total: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: COLORS.text,
  },
});
