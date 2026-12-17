import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { ShiftSettingsScreen } from '@/src/tenants/wayfarer/features/attendance/ShiftSettingsScreen';
import { canViewAttendance } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  (role) => canViewAttendance(role) || role === 'casual',
  serverScreen('ShiftSettings', ShiftSettingsScreen),
);
