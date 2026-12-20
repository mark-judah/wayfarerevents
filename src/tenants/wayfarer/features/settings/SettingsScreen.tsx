import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Toggle } from '@/src/core/ui/Toggle';
import { Button } from '@/src/core/ui/Button';
import { showDialog } from '@/src/core/ui/DialogHost';
import { useToast } from '@/src/core/ui/Toast';
import * as Biometric from '@/src/core/biometric';
import { displayName } from '@/src/core/auth/helpers';
import { useAuthStore } from '@/src/core/auth/store';
import { API_URL } from '@/src/core/config';
import { APP_VERSION } from '@/src/core/version';
import { COLORS, fontFamily, radius } from '@/src/core/theme';
import { initials } from '@/src/tenants/wayfarer/lib/format';
import {
  canViewAttendance,
  canViewMasterData,
  homeRouteForRole,
  resolveRole,
  ROLE_LABELS,
} from '@/src/tenants/wayfarer/navigation';

type IonIcon = ComponentProps<typeof Ionicons>['name'];

function siteHost(): string {
  return API_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '') || '—';
}

function SettingsRow({
  icon,
  label,
  detail,
  onPress,
  trailing,
  last,
}: {
  icon: IonIcon;
  label: string;
  detail?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  last?: boolean;
}) {
  const content = (
    <>
      <Ionicons name={icon} size={20} color={COLORS.forest} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowLabel} numberOfLines={1}>{label}</Text>
        {detail ? <Text style={s.rowDetail} numberOfLines={1}>{detail}</Text> : null}
      </View>
      {trailing ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} /> : null)}
    </>
  );
  if (!onPress) return <View style={[s.row, last ? s.rowLast : null]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        s.row,
        last ? s.rowLast : null,
        pressed ? { opacity: 0.85 } : null,
      ]}
    >
      {content}
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.group}>
      <Text style={s.groupTitle}>{title}</Text>
      <View style={s.groupBody}>{children}</View>
    </View>
  );
}

export function SettingsScreen() {
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  const roles = useAuthStore((s) => s.roles);
  const logout = useAuthStore((s) => s.logout);
  const impersonating = useAuthStore((s) => s.impersonating);
  const impersonatedBy = useAuthStore((s) => s.impersonatedBy);
  const stopImpersonation = useAuthStore((s) => s.stopImpersonation);
  const biometricEnabled = useAuthStore((s) => s.biometricEnabled);
  const setBiometricEnabled = useAuthStore((s) => s.setBiometricEnabled);
  const forgetDevice = useAuthStore((s) => s.forgetDevice);
  const toast = useToast();

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioToggling, setBioToggling] = useState(false);

  const name = displayName(fullName || email || 'Field user');
  const role = resolveRole(roles);
  // Master-data roles configure shift times from the Master data tab; team
  // leaders and HR keep the Settings shortcut because they have no master tab.
  const showShiftTimes =
    !canViewMasterData(role) && (canViewAttendance(role) || role === 'casual');

  useEffect(() => {
    let active = true;
    Biometric.isAvailable().then((value) => {
      if (active) setBioAvailable(value);
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleBiometric = (next: boolean) => {
    if (next) {
      router.push('/enable-biometrics');
      return;
    }
    showDialog(
      'Turn off fingerprint unlock?',
      'The saved password will be removed from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Turn off',
          style: 'destructive',
          onPress: async () => {
            setBioToggling(true);
            try {
              await setBiometricEnabled(false);
              toast.showSuccess('Fingerprint unlock disabled.');
            } finally {
              setBioToggling(false);
            }
          },
        },
      ],
    );
  };

  const confirmForget = () => {
    showDialog(
      'Forget this device?',
      'This signs you out and removes the saved fingerprint credentials and app data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Forget', style: 'destructive', onPress: async () => { await forgetDevice(); } },
      ],
    );
  };

  const canImpersonate =
    roles.includes('System Manager') || roles.includes('Administrator');

  const returnToAdmin = () => {
    showDialog(
      'Return to admin?',
      `Stop viewing the app as ${name} and restore ${impersonatedBy ?? 'your admin account'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Return to admin',
          onPress: async () => {
            const result = await stopImpersonation();
            if (!result.ok) {
              toast.showError(result.error);
              return;
            }
            toast.showSuccess(`Returned to ${result.fullName}.`);
            router.replace(homeRouteForRole(resolveRole(result.roles)) as never);
          },
        },
      ],
    );
  };

  const signOut = () => {
    showDialog(
      'Sign out?',
      'You will need your phone number or email and password to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: async () => { await logout(); } },
      ],
    );
  };

  return (
    <Screen title="Settings" back>
        <View style={s.persona}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials(fullName || email)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.name} numberOfLines={1}>{name}</Text>
            <Text style={s.email} numberOfLines={1}>
              {email && email !== name ? email : ROLE_LABELS[role]}
            </Text>
            <View style={s.rolePill}>
              <Text style={s.roleText}>{ROLE_LABELS[role]}</Text>
            </View>
          </View>
        </View>

        {impersonating ? (
          <Group title="Impersonation">
            <SettingsRow
              icon="return-up-back-outline"
              label={`Return to ${impersonatedBy ?? 'admin'}`}
              detail={`Currently viewing as ${name}`}
              onPress={returnToAdmin}
              last
            />
          </Group>
        ) : null}

        {canImpersonate && !impersonating ? (
          <Group title="Admin tools">
            <SettingsRow
              icon="people-outline"
              label="Impersonate user"
              detail="Sign in as another user and see what they see"
              onPress={() => router.push('/impersonate')}
              last
            />
          </Group>
        ) : null}

        <Group title="Account">
          <SettingsRow
            icon="finger-print-outline"
            label="Fingerprint unlock"
            detail={bioAvailable ? 'Unlock with fingerprint or face' : 'Not available on this device'}
            trailing={
              <Toggle
                value={biometricEnabled}
                onValueChange={toggleBiometric}
                disabled={(!bioAvailable && !biometricEnabled) || bioToggling}
                accessibilityLabel="Fingerprint unlock"
              />
            }
          />
          <SettingsRow
            icon="lock-closed-outline"
            label="Change password"
            onPress={() => router.push('/change-password')}
          />
          <SettingsRow
            icon="trash-outline"
            label="Forget this device"
            detail="Remove the session and saved fingerprint credentials"
            onPress={confirmForget}
            last
          />
        </Group>

        {showShiftTimes ? (
          <Group title="Organisation">
            <SettingsRow
              icon="time-outline"
              label="Shift times"
              detail="Day and night business hours"
              onPress={() => router.push('/shift-settings')}
              last
            />
          </Group>
        ) : null}

        <Button
          label="Sign out"
          variant="ghost"
          color={COLORS.danger}
          iconLeft="log-out-outline"
          onPress={signOut}
          fullWidth
        />
        <Text style={s.version}>Wayfarer Field v{APP_VERSION} · {siteHost()}</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  persona: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 20, paddingTop: 4 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: COLORS.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: COLORS.onPrimary, fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 26 },
  name: { color: COLORS.text, fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 26 },
  email: { color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 20 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: COLORS.successContainer,
  },
  roleText: { color: COLORS.forest, fontFamily: fontFamily.semiBold, fontSize: 12, lineHeight: 16 },
  group: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 14,
    marginBottom: 16,
  },
  groupTitle: {
    color: COLORS.textSecondary,
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  groupBody: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  rowLast: { borderBottomWidth: 0 },
  rowLabel: { color: COLORS.text, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 20 },
  rowDetail: { color: COLORS.textSecondary, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, marginTop: 1 },
  version: {
    color: COLORS.textMuted,
    fontFamily: fontFamily.mono,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 12,
  },
});
