import { useLocalSearchParams } from 'expo-router';
import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { TeamScreen } from '@/src/tenants/wayfarer/features/people/TeamScreen';
import { canViewAttendance, canViewCasuals } from '@/src/tenants/wayfarer/navigation';

function TeamRoute() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  return <TeamScreen eventId={id} />;
}

export default requireRole(
  (role) => canViewCasuals(role) || canViewAttendance(role) || role === 'casual',
  serverScreen('Team', TeamRoute),
);
