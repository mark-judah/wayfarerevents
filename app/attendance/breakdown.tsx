import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { AttendanceBreakdownScreen } from '@/src/tenants/wayfarer/features/attendance/AttendanceBreakdownScreen';
import { canViewAttendance } from '@/src/tenants/wayfarer/navigation';

export default requireRole(
  canViewAttendance,
  serverScreen('Attendance', AttendanceBreakdownScreen),
);
