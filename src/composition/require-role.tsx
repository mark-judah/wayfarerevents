import type { ComponentType } from 'react';
import { Redirect } from 'expo-router';
import { useAuthStore } from '@/src/core/auth/store';
import { resolveRole, type WayfarerRole } from '@/src/tenants/wayfarer/navigation';

/**
 * A route-level UX gate for screens reached outside the tab bar (deep links,
 * old links). The backend must enforce permissions as well; this only stops a
 * signed-in field user from opening a screen their role does not offer.
 */
export function requireRole(allowed: (role: WayfarerRole) => boolean, Screen: ComponentType) {
  function RoleScreen() {
    const roles = useAuthStore((s) => s.roles);
    if (!allowed(resolveRole(roles))) return <Redirect href="/(tabs)/home" />;
    return <Screen />;
  }
  RoleScreen.displayName = `RequireRole(${Screen.displayName ?? Screen.name ?? 'Screen'})`;
  return RoleScreen;
}
