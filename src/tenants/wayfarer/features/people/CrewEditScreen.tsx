import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { showDialog } from '@/src/core/ui/DialogHost';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { canCreateCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { fetchEventList } from '@/src/tenants/wayfarer/api/events-api';
import { fetchMyWork } from '@/src/tenants/wayfarer/api/my-work-api';
import {
  addEventCrew,
  fetchCrewProfile,
  findCrewById,
  registerCrewMember,
  resetCrewPassword,
  updateCrewProfile,
  type CrewMatch,
} from '@/src/tenants/wayfarer/api/people-api';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import { useCasualDetailStore } from '@/src/tenants/wayfarer/state/casual-detail-store';
import {
  isKenyanId,
  normalizeKenyanPhone,
  splitFullName,
} from '@/src/tenants/wayfarer/lib/people-rules';
import { EmploymentChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';
import { PhotoPicker } from '../shared/PhotoPicker';

type EventOption = { value: string; label: string; sublabel?: string };

export function CrewEditScreen() {
  const params = useLocalSearchParams<{ id?: string; event?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const initialEvent = typeof params.event === 'string' ? params.event : '';
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const isManager = canCreateCasuals(role);
  const editing = !!id;

  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<CrewMatch | null>(null);
  const [addingExisting, setAddingExisting] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [initialImage, setInitialImage] = useState<string | null>(null);
  const [employmentType, setEmploymentType] = useState('Casual');
  const [eventId, setEventId] = useState(initialEvent);
  const [eventOptions, setEventOptions] = useState<EventOption[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!editing) {
        try {
          let options: EventOption[] = [];
          if (isManager) {
            const page = await fetchEventList({ status: 'Open', limit: 100 });
            options = page.data.map((event) => ({
              value: event.id,
              label: event.name ?? event.id,
              sublabel: event.venue ?? undefined,
            }));
          } else {
            const work = await fetchMyWork();
            options = work.assignments
              .filter((assignment) => assignment.isTeamLeader === true)
              .map((assignment) => ({
                value: assignment.id,
                label: assignment.name,
                sublabel: assignment.venue ?? undefined,
              }));
          }
          if (!active) return;
          setEventOptions(options);
          if (initialEvent) setEventId(initialEvent);
        } catch (err) {
          if (active) setError(mapAxiosError(err).message);
        }
        return;
      }

      try {
        const profile = await fetchCrewProfile(id as string);
        if (!active) return;
        setName(profile.name);
        setPhone(profile.phone ?? '');
        setIdNumber(profile.idNumber ?? '');
        setImage(profile.photo);
        setInitialImage(profile.photo);
        setEmploymentType(profile.employmentType);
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
  }, [editing, id, initialEvent, isManager]);

  const confirmResetPassword = () => {
    if (!id) return;
    showDialog(
      'Reset password?',
      "The password will be reset to the person's phone number. They will be asked to change it the next time they sign in.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset password',
          onPress: async () => {
            setResetting(true);
            setError(null);
            try {
              await resetCrewPassword(id);
              toast.showSuccess('Password reset to the phone number.');
            } catch (err) {
              setError(mapAxiosError(err).message);
            } finally {
              setResetting(false);
            }
          },
        },
      ],
      { name: 'key-outline', tone: 'warn' },
    );
  };

  const addExistingToEvent = async () => {
    if (!duplicate || !eventId) return;
    setAddingExisting(true);
    setDuplicateError(null);
    try {
      await addEventCrew({ eventId, employeeId: duplicate.id });
      await useCasualsStore.getState().refresh();
      toast.showSuccess(`${duplicate.name} was added to the event team.`);
      router.back();
    } catch (err) {
      setDuplicateError(mapAxiosError(err).message);
    } finally {
      setAddingExisting(false);
    }
  };

  const submit = async () => {
    setError(null);
    setDuplicate(null);
    setDuplicateError(null);

    const parsedName = splitFullName(name);
    if (!parsedName) {
      setError("Enter the person's full name with at least two names.");
      return;
    }
    const normalizedPhone = normalizeKenyanPhone(phone);
    if (!normalizedPhone) {
      setError('Enter a valid Kenyan mobile phone number (for example 0712 345 678).');
      return;
    }
    const cleanId = idNumber.trim();
    if (!isKenyanId(cleanId)) {
      setError('Enter a valid Kenyan ID number (7 or 8 digits).');
      return;
    }
    if (!editing && !image) {
      setError("Take the person's photo before saving.");
      return;
    }
    if (!editing && !eventId && !isManager) {
      setError('Choose the event this person is joining.');
      return;
    }

    setSaving(true);
    try {
      const match = await findCrewById(cleanId, eventId || initialEvent || undefined);
      if (match.found && match.employee && match.employee.id !== id) {
        setDuplicate(match.employee);
        return;
      }

      if (!editing) {
        const created = await registerCrewMember({
          name: parsedName.fullName,
          phone: normalizedPhone,
          idNumber: cleanId,
          image: image as string,
          event: eventId || undefined,
        });
        await useCasualsStore.getState().refresh();
        toast.showSuccess(
          created.eventAssigned
            ? `${created.name} was registered and added to the event team.`
            : `${created.name} was registered.`,
        );
        router.back();
        return;
      }

      const updated = await updateCrewProfile({
        id: id as string,
        name: parsedName.fullName,
        phone: normalizedPhone,
        idNumber: cleanId,
        image: image !== initialImage ? image : undefined,
      });

      await useCasualsStore.getState().refresh();
      const detailState = useCasualDetailStore.getState();
      if (detailState.id === id) await detailState.refresh();
      toast.showSuccess(`${updated.name}'s profile was saved.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const selectedEventLabel = eventOptions.find((option) => option.value === eventId)?.label;

  return (
    <Screen
      title={editing ? 'Edit person' : 'New person'}
      back
      loading={loading}
      error={loadError}
      footer={
        <Button
          label={editing ? 'Save changes' : 'Register person'}
          onPress={() => void submit()}
          loading={saving}
        />
      }
    >
      <Text style={s.lead}>
        {editing
          ? 'Update the person’s details and photo. Event roles, pay and team leader are managed from the event team.'
          : 'Register a casual crew member. Their phone number is their username and initial password.'}
      </Text>

      {!editing && eventId ? (
        <Alert tone="info">
          This person will be added to {selectedEventLabel ?? 'the event team'} when you
          save. Set their role, pay and team leader from the event team afterwards.
        </Alert>
      ) : null}

      <Card title="Photo">
        <PhotoPicker
          value={image}
          name={name || 'New crew'}
          onChange={(url) => {
            setImage(url);
            if (error) setError(null);
          }}
        />
      </Card>

      <Card title="Personal details">
        {editing ? (
          <View style={s.typeRow}>
            <EmploymentChip employmentType={employmentType} />
          </View>
        ) : null}
        <Input
          label="Full name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (error) setError(null);
          }}
          placeholder="First name and last name"
          autoCapitalize="words"
        />
        <Input
          label="Phone number"
          value={phone}
          onChangeText={(value) => {
            setPhone(value);
            if (error) setError(null);
          }}
          placeholder="0712 345 678"
          keyboardType="phone-pad"
          maxLength={20}
        />
        <Input
          label="Kenyan ID number"
          value={idNumber}
          onChangeText={(value) => {
            setIdNumber(value.replace(/[^0-9]/g, ''));
            if (error) setError(null);
            if (duplicate) setDuplicate(null);
          }}
          placeholder="7 or 8 digits"
          keyboardType="number-pad"
          maxLength={8}
        />
      </Card>

      {duplicate ? (
        <Card title="Person already exists">
          <View style={s.duplicateRow}>
            <PersonPhoto photo={duplicate.photo} name={duplicate.name} size={64} />
            <View style={s.duplicateBody}>
              <Text style={s.duplicateName}>{duplicate.name}</Text>
              <Text style={s.duplicateMeta}>
                {[duplicate.idNumber ? `ID ${duplicate.idNumber}` : null, duplicate.phone]
                  .filter(Boolean)
                  .join(' · ') || 'Already registered'}
              </Text>
              <Text style={s.duplicateNote}>
                This ID number is already registered. Check the photo to confirm it is the
                same person.
              </Text>
            </View>
          </View>
          {duplicateError ? (
            <Text style={s.duplicateError}>{duplicateError}</Text>
          ) : null}
          <View style={s.duplicateActions}>
            {!editing && eventId ? (
              <Button
                label="Add to this event"
                iconLeft="person-add-outline"
                size="sm"
                loading={addingExisting}
                onPress={() => void addExistingToEvent()}
                style={s.duplicateButton}
              />
            ) : null}
            <Button
              label="Use a different ID"
              size="sm"
              variant="outline"
              onPress={() => setDuplicate(null)}
              style={s.duplicateButton}
            />
          </View>
        </Card>
      ) : null}

      {editing ? (
        <Card title="Account">
          <Button
            label="Reset password to phone number"
            iconLeft="key-outline"
            variant="outline"
            loading={resetting}
            onPress={confirmResetPassword}
          />
          <Text style={s.accountHint}>
            The person will be prompted to choose a new password when they next sign in.
          </Text>
        </Card>
      ) : null}

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        Kenyan ID numbers are checked for duplicates: if the ID is already registered you
        will see the existing person and their photo instead of creating a duplicate.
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
  context: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginBottom: spacing.md,
  },
  typeRow: { flexDirection: 'row', marginBottom: spacing.md },
  duplicateRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  duplicateBody: { flex: 1 },
  duplicateName: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  duplicateMeta: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  duplicateNote: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: spacing.xs,
  },
  duplicateError: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  duplicateActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  duplicateButton: { flexGrow: 1, flexBasis: 150 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: 48,
    paddingVertical: spacing.xs,
  },
  checkBody: { flex: 1 },
  checkLabel: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: COLORS.text,
  },
  checkDetail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginTop: 1,
  },
  accountHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginTop: spacing.sm,
  },
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textMuted,
    lineHeight: 17,
    marginTop: spacing.sm,
    borderRadius: borderRadius.sm,
  },
});
