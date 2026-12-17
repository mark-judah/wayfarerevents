import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { NewBreakageScreen } from '@/src/tenants/wayfarer/features/costs/NewBreakageScreen';
import { canViewCosts } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewCosts(role) || role === 'hrManager' || role === 'casual',
  serverScreen('Report breakage', NewBreakageScreen),
);
