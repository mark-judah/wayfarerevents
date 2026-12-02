import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { AttendanceOverviewScreen } from '@/src/tenants/wayfarer/features/attendance/AttendanceOverviewScreen';
import { canViewAttendance } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  canViewAttendance,
  serverScreen('Attendance', AttendanceOverviewScreen),
);
