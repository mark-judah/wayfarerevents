import { requireRole } from '@/src/composition/require-role';
import { CrewEditScreen } from '@/src/tenants/wayfarer/features/people/CrewEditScreen';
import { canCreateCasuals } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canCreateCasuals, CrewEditScreen);
