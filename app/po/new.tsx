import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewPurchaseOrderScreen } from '@/src/tenants/wayfarer/features/costs/NewPurchaseOrderScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'finance',
  serverScreen('New purchase order', NewPurchaseOrderScreen),
);
