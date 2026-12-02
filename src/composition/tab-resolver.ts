import { useMemo } from 'react';
import { useAuthStore } from '@/src/core/auth/store';
import { resolveRole, tabsForRole, type WayfarerTab } from '@/src/tenants/wayfarer/navigation';

/** The signed-in user's role family and the tabs their home offers. */
export function useTabs(): WayfarerTab[] {
  const roles = useAuthStore((s) => s.roles);
  return useMemo(() => tabsForRole(resolveRole(roles)), [roles]);
}
