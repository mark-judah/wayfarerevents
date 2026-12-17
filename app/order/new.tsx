import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewSalesOrderScreen } from '@/src/tenants/wayfarer/features/costs/NewSalesOrderScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'finance',
  serverScreen('New sales order', NewSalesOrderScreen),
);
