import { useLocalSearchParams } from 'expo-router';
import { requireRole } from '@/src/composition/require-role';
import { serverScreen } from '@/src/composition/server-screen';
import { AttendanceScreen } from '@/src/tenants/wayfarer/features/attendance/AttendanceScreen';
import { canViewAttendance } from '@/src/tenants/wayfarer/navigation';
import { todayISO } from '@/src/core/date';

function AttendanceEventRoute() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const date = typeof params.date === 'string' ? params.date : todayISO();
  return <AttendanceScreen eventId={id} date={date} />;
}

export default requireRole(
  (role) => canViewAttendance(role) || role === 'casual',
  serverScreen('Attendance', AttendanceEventRoute),
);
