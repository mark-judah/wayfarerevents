import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { CrewPhotoScreen } from '@/src/tenants/wayfarer/features/people/CrewPhotoScreen';
import { canViewCasuals } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCasuals(role) || role === 'casual',
  serverScreen('Crew', CrewPhotoScreen),
);
