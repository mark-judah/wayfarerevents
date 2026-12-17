import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { canViewCasuals } from '@/src/tenants/wayfarer/navigation';
import { PeopleHubScreen } from '@/src/tenants/wayfarer/features/hubs/PeopleHubScreen';

export default requireRole(canViewCasuals, serverScreen('Casuals', PeopleHubScreen));
