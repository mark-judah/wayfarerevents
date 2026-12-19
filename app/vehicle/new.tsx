import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { VehicleFormScreen } from '@/src/tenants/wayfarer/features/gate/VehicleFormScreen';
import { canViewMasterData } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  canViewMasterData,
  serverScreen('Vehicle', VehicleFormScreen),
);
