import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { Segmented } from '@/src/core/ui/Segmented';
import { useAuthStore } from '@/src/core/auth/store';
import { spacing } from '@/src/core/theme';
import {
  canCreateCasuals,
  canViewAttendance,
  canViewContacts,
  resolveRole,
} from '@/src/tenants/wayfarer/navigation';
import { CasualsScreen } from '../casuals/CasualsScreen';
import { AttendanceOverviewScreen } from '../attendance/AttendanceOverviewScreen';
import { HeaderIconButton, SettingsButton } from '../shared/HeaderIconButton';

type PeopleView = 'directory' | 'attendance';

export function PeopleHubScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const showAttendance = canViewAttendance(role);
  const showContacts = canViewContacts(role);
  const canCreate = canCreateCasuals(role);
  const [manualView, setManualView] = useState<PeopleView | null>(null);
  const view: PeopleView =
    manualView ?? (params.tab === 'attendance' && showAttendance ? 'attendance' : 'directory');

  return (
    <Screen
      title="People"
      subtitle="Crew directory and attendance"
      scroll={false}
      contentPadded={false}
      headerRight={
        <View style={s.headerActions}>
          <SettingsButton />
          {showContacts ? (
            <HeaderIconButton
              icon="people-circle-outline"
              label="Contacts"
              onPress={() => router.push('/contacts')}
            />
          ) : null}
          {view === 'directory' && canCreate ? (
            <Button
              label="New person"
              iconLeft="person-add-outline"
              size="sm"
              onPress={() => router.push('/crew/edit')}
            />
          ) : null}
        </View>
      }
    >
      {showAttendance ? (
        <View style={s.switcher}>
          <Segmented<PeopleView>
            value={view}
            options={[
              { value: 'directory', label: 'Directory' },
              { value: 'attendance', label: 'Attendance' },
            ]}
            onChange={setManualView}
          />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        {view === 'attendance' && showAttendance ? (
          <AttendanceOverviewScreen embedded />
        ) : (
          <CasualsScreen embedded />
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switcher: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
});
