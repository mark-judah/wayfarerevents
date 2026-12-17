import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { canViewFinance } from '@/src/tenants/wayfarer/navigation';
import { FinanceHubScreen } from '@/src/tenants/wayfarer/features/hubs/FinanceHubScreen';

export default requireRole(canViewFinance, serverScreen('Finance', FinanceHubScreen));
