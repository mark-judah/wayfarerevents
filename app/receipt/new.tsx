import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewReceiptScreen } from '@/src/tenants/wayfarer/features/costs/NewReceiptScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'finance',
  serverScreen('Record receipt', NewReceiptScreen),
);
