import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card, Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dropdown } from '@/src/core/ui/Dropdown';
import { DateSelector } from '@/src/core/ui/DateSelector';
import { Input } from '@/src/core/ui/Input';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { todayISO } from '@/src/core/date';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { createCasual } from '@/src/tenants/wayfarer/api/casuals-api';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';

const GENDERS = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' },
];

function strongPassword(value: string): boolean {
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(value),
  ).length;
  return value.length >= 10 && classes >= 3;
}

export function NewCasualScreen() {
  const toast = useToast();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [location, setLocation] = useState('');
  const [nextOfKin, setNextOfKin] = useState('');
  const [nextOfKinPhone, setNextOfKinPhone] = useState('');
  const [gender, setGender] = useState('Other');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [dateOfJoining, setDateOfJoining] = useState(todayISO());
  const [createUser, setCreateUser] = useState(false);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid =
    firstName.trim().length > 0 &&
    dateOfBirth.trim().length > 0 &&
    (!createUser || (email.trim().length > 0 && strongPassword(password)));

  const submit = async () => {
    if (!firstName.trim()) {
      setError("Enter the casual's first name.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
      setError('Enter the date of birth as YYYY-MM-DD.');
      return;
    }
    if (createUser && !email.trim()) {
      setError('Enter an email for the user account.');
      return;
    }
    if (createUser && !strongPassword(password)) {
      setError(
        'Use at least 10 characters with mixed case, a number or a symbol.',
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await createCasual({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        gender,
        dateOfBirth: dateOfBirth.trim(),
        dateOfJoining,
        idNumber: idNumber.trim(),
        location: location.trim(),
        nextOfKin: nextOfKin.trim(),
        nextOfKinPhone: nextOfKinPhone.trim(),
        createUser,
        password,
      });
      await useCasualsStore.getState().refresh();
      toast.showSuccess(
        created.userCreated
          ? `${created.name} added with a user account.`
          : `${created.name} added as a casual.`,
      );
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="New casual"
      back
      footer={
        <Button label="Add casual" onPress={submit} loading={saving} disabled={!valid} />
      }
    >
      <Text style={s.lead}>
        Add a casual employee to the People directory. Tick the account option if they
        also need to sign in to the app.
      </Text>

      <Card title="Personal details">
        <Input
          label="First name"
          value={firstName}
          onChangeText={(value) => {
            setFirstName(value);
            if (error) setError(null);
          }}
          placeholder="First name"
          autoCapitalize="words"
        />
        <Input
          label="Last name"
          value={lastName}
          onChangeText={setLastName}
          placeholder="Optional"
          autoCapitalize="words"
        />
        <Dropdown
          label="Gender"
          value={gender}
          options={GENDERS}
          searchable={false}
          onChange={setGender}
        />
        <Input
          label="Date of birth"
          value={dateOfBirth}
          onChangeText={(value) => {
            setDateOfBirth(value);
            if (error) setError(null);
          }}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
        />
      </Card>

      <Card title="Identity and next of kin">
        <Input
          label="ID number"
          value={idNumber}
          onChangeText={setIdNumber}
          placeholder="National ID / passport"
          autoCapitalize="characters"
        />
        <Input
          label="Location"
          value={location}
          onChangeText={setLocation}
          placeholder="Home area / town"
          autoCapitalize="words"
        />
        <Input
          label="Next of kin"
          value={nextOfKin}
          onChangeText={setNextOfKin}
          placeholder="Full name"
          autoCapitalize="words"
        />
        <Input
          label="Next of kin phone"
          value={nextOfKinPhone}
          onChangeText={setNextOfKinPhone}
          placeholder="Phone number"
          keyboardType="phone-pad"
        />
      </Card>

      <Card title="Contact and start">
        <Input
          label="Phone"
          value={phone}
          onChangeText={setPhone}
          placeholder="Optional"
          keyboardType="phone-pad"
        />
        <Input
          label="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (error) setError(null);
          }}
          placeholder={createUser ? 'Required for the login' : 'Optional'}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <DateSelector
          label="Date of joining"
          value={dateOfJoining}
          onChange={setDateOfJoining}
          maxDate={todayISO()}
        />
      </Card>

      <Card title="App account">
        <Pressable
          onPress={() => {
            setCreateUser((current) => !current);
            if (error) setError(null);
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: createUser }}
          style={({ pressed }) => [s.checkRow, pressed && { opacity: 0.85 }]}
        >
          <Ionicons
            name={createUser ? 'checkbox' : 'square-outline'}
            size={24}
            color={createUser ? COLORS.primary : COLORS.textSecondary}
          />
          <View style={s.checkBody}>
            <Text style={s.checkLabel}>Create a user account</Text>
            <Text style={s.checkDetail}>
              Uses the email above. The account gets the Casual role profile.
            </Text>
          </View>
        </Pressable>
        {createUser ? (
          <Input
            label="Password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (error) setError(null);
            }}
            placeholder="At least 10 characters, mixed case + number/symbol"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : null}
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <Text style={s.note}>
        The employment type is set to Casual and the status to Active. New logins
        need at least 10 characters with mixed case, a number or a symbol.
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
  note: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: spacing.sm,
  },
});
