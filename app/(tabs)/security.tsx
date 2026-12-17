import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { canViewSecurity } from '@/src/tenants/wayfarer/navigation';
import { SecurityHubScreen } from '@/src/tenants/wayfarer/features/hubs/SecurityHubScreen';

export default requireRole(canViewSecurity, serverScreen('Gate', SecurityHubScreen));
