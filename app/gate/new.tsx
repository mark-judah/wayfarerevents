import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { GateEntryScreen } from '@/src/tenants/wayfarer/features/gate/GateEntryScreen';
import { canViewSecurity } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewSecurity, serverScreen('Gate entry', GateEntryScreen));
