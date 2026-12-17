import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Alert } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { Dialog } from '@/src/core/ui/Dialog';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { Screen } from '@/src/core/ui/Screen';
import { SearchField } from '@/src/core/ui/SearchField';
import { SkeletonRows } from '@/src/core/ui/SkeletonList';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { listImpersonationUsers, type ImpersonationUser } from '@/src/core/auth/api';
import { useAuthStore } from '@/src/core/auth/store';
import { spacing } from '@/src/core/theme';
import { homeRouteForRole, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { ListCard, ListRow } from '../shared/List';
import { StatusChip } from '../shared/StatusChip';

export function ImpersonationScreen() {
  const toast = useToast();
  const roles = useAuthStore((s) => s.roles);
  const impersonating = useAuthStore((s) => s.impersonating);
  const impersonatedBy = useAuthStore((s) => s.impersonatedBy);
  const fullName = useAuthStore((s) => s.fullName);
  const allowed = roles.includes('System Manager') || roles.includes('Administrator');

  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<ImpersonationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<ImpersonationUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    const timer = setTimeout(
      () => {
        setLoading(true);
        listImpersonationUsers(query)
          .then((data) => {
            if (active) {
              setUsers(data);
              setError(null);
            }
          })
          .catch((err) => {
            if (active) setError(mapAxiosError(err).message);
          })
          .finally(() => {
            if (active) setLoading(false);
          });
      },
      query.trim() ? 250 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, reloadKey, allowed]);

  if (!allowed) {
    return (
      <Screen title="Impersonate" back>
        <Alert tone="danger">Only a user with the System Manager role can impersonate users.</Alert>
      </Screen>
    );
  }

  const confirm = async () => {
    if (!selected) return;
    setBusy(true);
    setActionError(null);
    const result = await useAuthStore.getState().impersonate(selected.id);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    toast.showSuccess(`Signed in as ${result.fullName}.`);
    setSelected(null);
    router.replace(homeRouteForRole(resolveRole(result.roles)) as never);
  };

  const returnToAdmin = async () => {
    setBusy(true);
    const result = await useAuthStore.getState().stopImpersonation();
    setBusy(false);
    if (!result.ok) {
      toast.showError(result.error);
      return;
    }
    toast.showSuccess(`Returned to ${result.fullName}.`);
    router.replace(homeRouteForRole(resolveRole(result.roles)) as never);
  };

  return (
    <Screen
      title="Impersonate a user"
      subtitle="See the app exactly as another user sees it"
      back
      onRefresh={() => setReloadKey((value) => value + 1)}
    >
      {impersonating ? (
        <View style={s.currentBox}>
          <Alert tone="info">
            Currently viewing as {fullName || 'another user'} (admin: {impersonatedBy || 'Administrator'}).
            Return to your admin account before impersonating another user.
          </Alert>
          <Button
            label="Return to admin"
            size="sm"
            loading={busy}
            onPress={() => void returnToAdmin()}
            style={s.returnButton}
          />
        </View>
      ) : null}

      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name, email or phone…"
        showAction={false}
      />

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? <SkeletonRows count={5} /> : null}
      {!loading && users.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No users found"
          body="Try a different name, email address or phone number."
        />
      ) : null}
      {!loading && users.length > 0 ? (
        <ListCard>
          {users.map((user, index) => (
            <ListRow
              key={user.id}
              first={index === 0}
              title={user.fullName}
              subtitle={user.email || user.id}
              chevron={!user.isCurrent}
              trailing={
                user.isCurrent ? (
                  <StatusChip label="This session" tone="neutral" dot={false} />
                ) : undefined
              }
              onPress={user.isCurrent ? undefined : () => {
                setActionError(null);
                setSelected(user);
              }}
              accessibilityLabel={`Impersonate ${user.fullName}`}
            />
          ))}
        </ListCard>
      ) : null}

      <Dialog
        visible={selected != null}
        onClose={() => {
          if (!busy) setSelected(null);
        }}
        closeButton
        align="left"
        title={selected ? `Sign in as ${selected.fullName}?` : 'Impersonate user'}
        subtitle={
          selected
            ? `You will see the app exactly as ${selected.fullName} does. Your admin session stays saved so you can return without a password.`
            : undefined
        }
        busy={busy}
        actions={
          <>
            <Button
              label="Cancel"
              variant="ghost"
              size="sm"
              disabled={busy}
              onPress={() => setSelected(null)}
            />
            <Button
              label="Sign in as user"
              size="sm"
              loading={busy}
              onPress={() => void confirm()}
            />
          </>
        }
      >
        <Alert tone="info">The server records this impersonation for the audit trail.</Alert>
        {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
      </Dialog>
    </Screen>
  );
}

const s = StyleSheet.create({
  currentBox: { marginBottom: spacing.md },
  returnButton: { alignSelf: 'flex-start', marginTop: spacing.sm },
});
