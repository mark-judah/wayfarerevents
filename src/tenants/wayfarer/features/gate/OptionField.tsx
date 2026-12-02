import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dialog } from '@/src/core/ui/Dialog';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { mapAxiosError } from '@/src/core/api/client';
import { createGateOption, type GateOptionKind } from '@/src/tenants/wayfarer/api/gate-api';

type Props = {
  kind: GateOptionKind;
  label: string;
  value: string | null;
  options: string[];
  onChange: (value: string) => void;
  onCreated: (value: string) => void;
  searchable?: boolean;
};

/** A configurable gate option with an inline "add" action. */
export function OptionField({
  kind,
  label,
  value,
  options,
  onChange,
  onCreated,
  searchable = true,
}: Props) {
  const [adding, setAdding] = useState(false);
  const [newValue, setNewValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const add = async () => {
    const cleaned = newValue.trim();
    if (!cleaned) {
      setError('Enter the new option.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await createGateOption(kind, cleaned);
      onCreated(result.value);
      onChange(result.value);
      setAdding(false);
      setNewValue('');
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={s.wrap}>
      <Dropdown
        label={label}
        value={value}
        options={options.map((option) => ({ value: option, label: option }))}
        placeholder={`Choose ${label.toLowerCase()}`}
        searchable={searchable}
        onChange={onChange}
      />
      <View style={s.addRow}>
        <Pressable
          onPress={() => {
            setError(null);
            setAdding(true);
          }}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Add a new ${label.toLowerCase()}`}
        >
          <Text style={s.addLink}>+ Add a new {label.toLowerCase()}</Text>
        </Pressable>
      </View>

      <Dialog
        visible={adding}
        onClose={() => setAdding(false)}
        closeButton
        align="left"
        title={`Add ${label.toLowerCase()}`}
        subtitle="This becomes available in the dropdown for everyone."
        actions={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              size="sm"
              onPress={() => setAdding(false)}
            />
            <Button label="Add" size="sm" onPress={add} loading={saving} />
          </>
        }
      >
        <Input
          label={label}
          value={newValue}
          onChangeText={(text) => {
            setNewValue(text);
            if (error) setError(null);
          }}
          placeholder={`New ${label.toLowerCase()}`}
          autoCapitalize="sentences"
        />
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </Dialog>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  addRow: { marginTop: -spacing.sm },
  addLink: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.primary,
    paddingVertical: spacing.xs,
  },
});
