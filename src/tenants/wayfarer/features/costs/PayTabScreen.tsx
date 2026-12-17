import { useAuthStore } from '@/src/core/auth/store';
import { resolveRole } from '@/src/tenants/wayfarer/navigation';
import { FinancePayScreen } from './FinancePayScreen';
import { MyPaymentsScreen } from './MyPaymentsScreen';

/** Casuals see the payments they have actually received; finance gets the
 *  full payments ledger of money in and out. */
export function PayTabScreen() {
  const role = resolveRole(useAuthStore((s) => s.roles));
  return role === 'finance' ? <FinancePayScreen /> : <MyPaymentsScreen />;
}
