import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { PayClaimScreen } from '@/src/tenants/wayfarer/features/costs/PayClaimScreen';
import { canApproveClaims } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canApproveClaims(role) || role === 'finance',
  serverScreen('Pay claim', PayClaimScreen),
);
