import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { fetchGateOptions, fetchVehicles, saveVehicle } from '@/src/tenants/wayfarer/api/gate-api';

export function VehicleFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' && params.id ? params.id : '';
  const editing = id !== '';
  const toast = useToast();

  const [plate, setPlate] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [vehicleTypes, setVehicleTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const options = await fetchGateOptions();
        if (!active) return;
        setVehicleTypes(options.vehicleTypes);
        if (editing) {
          const rows = await fetchVehicles('', id);
          if (!active) return;
          const found = rows.find((row) => row.id === id) ?? rows[0];
          if (found) {
            setPlate(found.plate);
            setVehicleType(found.vehicleType ?? '');
            setMake(found.make && found.make !== 'Not recorded' ? found.make : '');
            setModel(found.model && found.model !== 'Not recorded' ? found.model : '');
          } else {
            setLoadError('Vehicle not found.');
          }
        }
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(mapAxiosError(err).message);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [editing, id]);

  const typeOptions = useMemo(() => {
    const unique = [...new Set([...vehicleTypes, ...(vehicleType ? [vehicleType] : [])])];
    return unique.map((value) => ({ value, label: value }));
  }, [vehicleTypes, vehicleType]);

  const submit = async () => {
    setError(null);
    if (!editing && !plate.trim()) {
      setError('Enter the vehicle number plate.');
      return;
    }
    if (!vehicleType.trim()) {
      setError('Choose the vehicle type.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveVehicle({
        id: editing ? id : undefined,
        licensePlate: editing ? plate : plate.trim(),
        vehicleType: vehicleType.trim(),
        make: make.trim(),
        model: model.trim(),
      });
      toast.showSuccess(`Vehicle ${saved.plate} saved.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title={editing ? 'Edit vehicle' : 'New vehicle'}
      back
      loading={loading}
      error={loadError}
      footer={<Button label="Save vehicle" onPress={() => void submit()} loading={saving} />}
    >
      <Text style={s.lead}>
        Vehicles registered here are available in gate entry and vehicle planning. Number plates
        are normalised and checked against the configured plate formats.
      </Text>
      <Card title="Vehicle">
        {editing ? (
          <Text style={s.plateLine}>Number plate: {plate}</Text>
        ) : (
          <Input
            label="Number plate"
            value={plate}
            onChangeText={(value) => {
              setPlate(value.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="e.g. KDA 123A"
            autoCapitalize="characters"
          />
        )}
        <Dropdown
          label="Vehicle type"
          value={vehicleType || null}
          options={typeOptions}
          placeholder="Choose vehicle type"
          searchable={false}
          onChange={(value) => {
            setVehicleType(value);
            if (error) setError(null);
          }}
        />
        <Input
          label="Make (optional)"
          value={make}
          onChangeText={setMake}
          placeholder="e.g. Toyota"
          autoCapitalize="words"
        />
        <Input
          label="Model (optional)"
          value={model}
          onChangeText={setModel}
          placeholder="e.g. Hilux"
          autoCapitalize="words"
        />
        {editing ? (
          <Text style={s.hint}>
            The number plate cannot be changed after creation because gate entries and plans
            reference it.
          </Text>
        ) : (
          <Text style={s.hint}>
            Use a standard Kenyan plate format, for example KDA 123A or KAA 123.
          </Text>
        )}
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: spacing.lg,
  },
  plateLine: {
    fontFamily: fontFamily.monoBold,
    fontSize: fontSize.md,
    lineHeight: 22,
    color: COLORS.ink,
    marginBottom: spacing.md,
  },
  hint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 17,
    color: COLORS.textSecondary,
    marginTop: spacing.xs,
  },
});
