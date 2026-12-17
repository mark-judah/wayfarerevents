import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { canViewMasterData } from '@/src/tenants/wayfarer/navigation';
import { MasterDataScreen } from '@/src/tenants/wayfarer/features/costs/MasterDataScreen';

export default requireRole(canViewMasterData, serverScreen('Master data', MasterDataScreen));
