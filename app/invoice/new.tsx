import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewSalesInvoiceScreen } from '@/src/tenants/wayfarer/features/costs/NewSalesInvoiceScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'finance',
  serverScreen('New sales invoice', NewSalesInvoiceScreen),
);
