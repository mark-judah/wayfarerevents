import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { EventDetailScreen } from '@/src/tenants/wayfarer/features/events/EventDetailScreen';
import { canViewEvents } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewEvents, serverScreen('Event', EventDetailScreen));
