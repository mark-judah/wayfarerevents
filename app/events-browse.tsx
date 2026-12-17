import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { EventListScreen } from '@/src/tenants/wayfarer/features/events/EventListScreen';
import { canViewEvents } from '@/src/tenants/wayfarer/navigation';

function EventsBrowseRoute() {
  return <EventListScreen back />;
}

export default requireRole(canViewEvents, serverScreen('Events', EventsBrowseRoute));
