import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { CasualDetailScreen } from '@/src/tenants/wayfarer/features/casuals/CasualDetailScreen';
import { canViewCasuals } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewCasuals, serverScreen('Casual', CasualDetailScreen));
