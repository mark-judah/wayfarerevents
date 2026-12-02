import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { GateLogScreen } from '@/src/tenants/wayfarer/features/gate/GateLogScreen';
import { canViewSecurity } from '@/src/tenants/wayfarer/navigation';

export default requireRole(canViewSecurity, serverScreen('Gate', GateLogScreen));
