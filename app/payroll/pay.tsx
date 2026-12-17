import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { PayCrewScreen } from '@/src/tenants/wayfarer/features/costs/PayCrewScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewCosts, serverScreen('Pay crew', PayCrewScreen));
