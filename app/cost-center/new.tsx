import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewCostCenterScreen } from '@/src/tenants/wayfarer/features/costs/NewCostCenterScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'finance',
  serverScreen('New cost centre', NewCostCenterScreen),
);
