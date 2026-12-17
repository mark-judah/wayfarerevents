import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Input } from '@/src/core/ui/Input';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import {
  fetchShiftSettings,
  updateShiftSettings,
} from '@/src/tenants/wayfarer/api/attendance-api';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function shiftTimes(
  shifts: { name: string; startTime: string | null; endTime: string | null }[],
  name: string,
): { start: string; end: string } {
  const found = shifts.find((shift) => shift.name.toLowerCase() === name.toLowerCase());
  return { start: found?.startTime ?? '', end: found?.endTime ?? '' };
}

export function ShiftSettingsScreen({
  embedded = false,
  onSaved,
}: {
  embedded?: boolean;
  onSaved?: () => void;
} = {}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dayStart, setDayStart] = useState('08:00');
  const [dayEnd, setDayEnd] = useState('17:00');
  const [nightStart, setNightStart] = useState('17:00');
  const [nightEnd, setNightEnd] = useState('08:00');

  useEffect(() => {
    let active = true;
    fetchShiftSettings()
      .then((data) => {
        if (!active) return;
        setCanEdit(data.canEdit === true);
        const day = shiftTimes(data.shifts, 'Day');
        const night = shiftTimes(data.shifts, 'Night');
        setDayStart(day.start);
        setDayEnd(day.end);
        setNightStart(night.start);
        setNightEnd(night.end);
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

  const save = async () => {
    setError(null);
    const times = [dayStart, dayEnd, nightStart, nightEnd];
    if (times.some((value) => !TIME_PATTERN.test(value.trim()))) {
      setError('Enter each time as HH:MM in 24-hour time (for example 08:00 or 17:30).');
      return;
    }
    setSaving(true);
    try {
      await updateShiftSettings({
        dayStart: dayStart.trim(),
        dayEnd: dayEnd.trim(),
        nightStart: nightStart.trim(),
        nightEnd: nightEnd.trim(),
      });
      toast.showSuccess('Shift times updated.');
      if (embedded) {
        onSaved?.();
      } else {
        router.back();
      }
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const form = (
    <>
      <Text style={s.lead}>
        Day and Night are global shift definitions used for attendance, Shift Assignments and
        claims. Times are 24-hour HH:MM. The shifts must not overlap.
      </Text>

      {!canEdit ? (
        <Alert tone="info">
          Only the Project Manager or a Team Leader can change shift times.
        </Alert>
      ) : null}

      <Card title="Day shift">
        <Input
          label="Start time"
          value={dayStart}
          onChangeText={(value) => {
            setDayStart(value);
            if (error) setError(null);
          }}
          placeholder="08:00"
          editable={canEdit}
          autoCapitalize="none"
          maxLength={5}
        />
        <Input
          label="End time"
          value={dayEnd}
          onChangeText={(value) => {
            setDayEnd(value);
            if (error) setError(null);
          }}
          placeholder="17:00"
          editable={canEdit}
          autoCapitalize="none"
          maxLength={5}
        />
      </Card>

      <Card title="Night shift">
        <Input
          label="Start time"
          value={nightStart}
          onChangeText={(value) => {
            setNightStart(value);
            if (error) setError(null);
          }}
          placeholder="17:00"
          editable={canEdit}
          autoCapitalize="none"
          maxLength={5}
        />
        <Input
          label="End time"
          value={nightEnd}
          onChangeText={(value) => {
            setNightEnd(value);
            if (error) setError(null);
          }}
          placeholder="08:00"
          editable={canEdit}
          autoCapitalize="none"
          maxLength={5}
        />
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        A night shift whose end time is earlier than its start time crosses midnight (for
        example 17:00 to 08:00). Day and Night can meet at the boundary or leave a gap, but
        cannot overlap, otherwise a person cannot be marked in both shifts.
      </Text>
    </>
  );

  if (embedded) {
    if (loading) return <SkeletonRows count={2} />;
    if (loadError) return <Alert tone="danger">{loadError}</Alert>;
    return (
      <View>
        {form}
        {canEdit ? (
          <Button
            label="Save shift times"
            onPress={() => void save()}
            loading={saving}
            style={s.saveButton}
          />
        ) : null}
      </View>
    );
  }

  return (
    <Screen
      title="Shift times"
      back
      loading={loading}
      error={loadError}
      footer={
        canEdit ? <Button label="Save shift times" onPress={() => void save()} loading={saving} /> : undefined
      }
    >
      {loading || loadError ? null : form}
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
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
  saveButton: { marginTop: spacing.md },
});
