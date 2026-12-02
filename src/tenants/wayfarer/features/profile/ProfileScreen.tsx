import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/core/ui/Screen';
import { Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { showDialog } from '@/src/core/ui/DialogHost';
import { useToast } from '@/src/core/ui/Toast';
import * as Biometric from '@/src/core/biometric';
import { displayName } from '@/src/core/auth/helpers';
import { useAuthStore } from '@/src/core/auth/store';
import { API_URL } from '@/src/core/config';
import { APP_VERSION } from '@/src/core/version';
import {
  COLORS,
  fontFamily,
  fontSize,
  shadow,
  spacing,
} from '@/src/core/theme';
import { initials } from '@/src/tenants/wayfarer/lib/format';
import {
  canViewAttendance,
  canViewContacts,
  canViewSecurity,
  ROLE_LABELS,
  resolveRole,
  tabsForRole,
} from '@/src/tenants/wayfarer/navigation';

function siteHost(): string {
  return API_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '') || '—';
}

export function WayfarerProfileScreen() {
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  const roles = useAuthStore((s) => s.roles);
  const logout = useAuthStore((s) => s.logout);
  const biometricEnabled = useAuthStore((s) => s.biometricEnabled);
  const setBiometricEnabled = useAuthStore((s) => s.setBiometricEnabled);
  const forgetDevice = useAuthStore((s) => s.forgetDevice);
  const toast = useToast();

  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioToggling, setBioToggling] = useState(false);
  const [rolesExpanded, setRolesExpanded] = useState(false);

  const name = displayName(fullName || email || 'Field user');
  const role = resolveRole(roles);
  const hasGateTab = tabsForRole(role).some((tab) => tab.name === 'gate');
  const showGateLink = canViewSecurity(role) && !hasGateTab;
  const showAttendance = canViewAttendance(role);
  const showContacts = canViewContacts(role);

  useEffect(() => {
    let active = true;
    Biometric.isAvailable().then((value) => {
      if (active) setBioAvailable(value);
    });
    return () => { active = false; };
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
        {
          text: 'Forget',
          style: 'destructive',
          onPress: async () => {
            await forgetDevice();
          },
        },
      ],
    );
  };

  const signOut = () => {
    showDialog(
      'Sign out?',
      'You will need your email and password to sign in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: async () => {
            // The root layout's session reset clears every tenant store.
            await logout();
          },
        },
      ],
    );
  };

  return (
    <Screen title="More">
      <View style={s.profile}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{initials(fullName || email)}</Text>
        </View>
        <View style={s.profileBody}>
          <Text style={s.name} numberOfLines={1}>{name}</Text>
          {email && email !== name ? (
            <Text style={s.email} numberOfLines={1}>{email}</Text>
          ) : null}
          <Text style={s.roleText}>{ROLE_LABELS[role]}</Text>
        </View>
      </View>

      {showContacts ? (
        <Card title="Directory">
          <Pressable
            onPress={() => router.push('/contacts')}
            android_ripple={{ color: COLORS.primaryContainer }}
            style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
          >
            <View style={s.menuIcon}><Ionicons name="people-outline" size={18} color={COLORS.primary} /></View>
            <View style={s.menuBody}>
              <Text style={s.menuLabel}>Contacts</Text>
              <Text style={s.menuDetail}>
                Employees, suppliers, contractors, visitors, customers and events
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
          </Pressable>
        </Card>
      ) : null}

      <Card title="Workspace">
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>Server</Text>
          <Text style={s.infoValue} numberOfLines={1}>{siteHost()}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>App version</Text>
          <Text style={s.infoValue}>v{APP_VERSION}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>Roles on this site</Text>
          <Text style={s.infoValue} numberOfLines={rolesExpanded ? undefined : 2}>
            {roles.length
              ? `${roles.slice(0, rolesExpanded ? roles.length : 3).join(', ')}${
                  roles.length > 3 && !rolesExpanded ? `, +${roles.length - 3} more` : ''
                }`
              : 'None returned'}
          </Text>
        </View>
        {roles.length > 3 ? (
          <Pressable
            onPress={() => setRolesExpanded((value) => !value)}
            style={({ pressed }) => [s.expandRoles, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityState={{ expanded: rolesExpanded }}
          >
            <Text style={s.expandRolesText}>
              {rolesExpanded ? 'Show fewer roles' : `Show all ${roles.length} roles`}
            </Text>
            <Ionicons
              name={rolesExpanded ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.textSecondary}
            />
          </Pressable>
        ) : null}
      </Card>

      {showAttendance || showGateLink ? (
        <Card title="Operations">
          {showAttendance ? (
            <Pressable
              onPress={() => router.push('/attendance')}
              style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
            >
              <View style={s.menuIcon}><Ionicons name="calendar-number-outline" size={18} color={COLORS.primary} /></View>
              <View style={s.menuBody}>
                <Text style={s.menuLabel}>eAttendance</Text>
                <Text style={s.menuDetail}>Mark event crew present, half day or absent</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
            </Pressable>
          ) : null}
          {showGateLink ? (
            <Pressable
              onPress={() => router.push('/security')}
              style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
            >
              <View style={s.menuIcon}><Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} /></View>
              <View style={s.menuBody}>
                <Text style={s.menuLabel}>Gate log</Text>
                <Text style={s.menuDetail}>Visitors, suppliers, POs, delivery notes and vehicles</Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      <Card title="Device & access">
        <View style={s.supportRow}>
          <View style={s.menuIcon}><Ionicons name="finger-print" size={18} color={COLORS.primary} /></View>
          <View style={s.menuBody}>
            <Text style={s.menuLabel}>Fingerprint unlock</Text>
            <Text style={s.menuDetail}>
              {bioAvailable
                ? 'Unlock with fingerprint or face'
                : 'Not available on this device'}
            </Text>
          </View>
          <Switch
            value={biometricEnabled}
            onValueChange={toggleBiometric}
            disabled={(!bioAvailable && !biometricEnabled) || bioToggling}
            trackColor={{ false: COLORS.border, true: COLORS.primary }}
            thumbColor={COLORS.surface}
          />
        </View>
        <Pressable
          onPress={() => router.push('/change-password')}
          style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
        >
          <View style={s.menuIcon}><Ionicons name="key-outline" size={18} color={COLORS.primary} /></View>
          <View style={s.menuBody}>
            <Text style={s.menuLabel}>Change password</Text>
            <Text style={s.menuDetail}>Update your account password</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/debug-log')}
          style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
        >
          <View style={s.menuIcon}><Ionicons name="pulse-outline" size={18} color={COLORS.primary} /></View>
          <View style={s.menuBody}>
            <Text style={s.menuLabel}>Request log</Text>
            <Text style={s.menuDetail}>Requests, responses and errors on this device</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
        </Pressable>
        <Pressable
          onPress={confirmForget}
          style={({ pressed }) => [s.supportRow, pressed && { opacity: 0.85 }]}
        >
          <View style={[s.menuIcon, s.menuIconDanger]}><Ionicons name="trash-outline" size={18} color={COLORS.danger} /></View>
          <View style={s.menuBody}>
            <Text style={[s.menuLabel, { color: COLORS.danger }]}>Forget this device</Text>
            <Text style={s.menuDetail}>Remove the session and saved fingerprint credentials</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={COLORS.textSecondary} />
        </Pressable>
      </Card>

      <Button
        label="Sign out"
        variant="outline"
        color={COLORS.danger}
        iconLeft="log-out-outline"
        onPress={signOut}
        style={{ marginTop: spacing.xl }}
      />

      <Text style={s.footer}>Wayfarer Field, v{APP_VERSION}</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.sm,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fontFamily.extraBold,
    fontSize: fontSize.xl,
    color: COLORS.onPrimary,
  },
  profileBody: { flex: 1 },
  name: {
    fontFamily: fontFamily.extraBold,
    fontSize: 20,
    color: COLORS.text,
  },
  email: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  roleText: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.primary,
    marginTop: spacing.xs,
  },
  menuIcon: {
    width: 24,
    height: 24,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  menuIconDanger: {},
  expandRoles: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: spacing.sm,
  },
  expandRolesText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  infoLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textSecondary,
  },
  infoValue: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: COLORS.text,
    textAlign: 'right',
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  menuBody: { flex: 1 },
  menuLabel: { fontFamily: fontFamily.medium, fontSize: fontSize.md, color: COLORS.text },
  menuDetail: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
  },
  footer: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
