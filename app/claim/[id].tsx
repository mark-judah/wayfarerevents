import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { ClaimDetailScreen } from '@/src/tenants/wayfarer/features/claims/ClaimDetailScreen';
import { canViewEvents } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewEvents, serverScreen('Claim', ClaimDetailScreen));
