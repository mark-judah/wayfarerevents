import { useAuthStore } from '@/src/core/auth/store';
import { canFileOwnClaims, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { ClaimsScreen } from './ClaimsScreen';
import { MyClaimsScreen } from './MyClaimsScreen';

/** The Claims tab is the event claims book for planners, and a personal claim
 *  list for casuals (who must never load the event portfolio). */
export function ClaimsTabScreen() {
  const role = resolveRole(useAuthStore((s) => s.roles));
  return canFileOwnClaims(role) ? <MyClaimsScreen /> : <ClaimsScreen />;
}
