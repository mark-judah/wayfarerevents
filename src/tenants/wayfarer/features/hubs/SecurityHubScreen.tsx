import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { Segmented } from '@/src/core/ui/Segmented';
import { useAuthStore } from '@/src/core/auth/store';
import { spacing } from '@/src/core/theme';
import { resolveRole } from '@/src/tenants/wayfarer/navigation';
import { SecurityOverviewScreen } from '../gate/SecurityOverviewScreen';
import { GateLogScreen } from '../gate/GateLogScreen';
import { VehiclePlanView } from '../gate/VehiclePlanView';
import { SettingsButton } from '../shared/HeaderIconButton';

type SecurityView = 'overview' | 'gate' | 'vehicles';

export function SecurityHubScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const showOverview =
    role === 'securitySupervisor' ||
    role === 'director' ||
    role === 'admin' ||
    role === 'projectManager';
  const [manualView, setManualView] = useState<SecurityView | null>(null);
  const defaultView: SecurityView = showOverview ? 'overview' : 'gate';
  const view: SecurityView =
    manualView ??
    (params.tab === 'gate'
      ? 'gate'
      : params.tab === 'vehicles'
        ? 'vehicles'
        : params.tab === 'overview' && showOverview
          ? 'overview'
          : defaultView);

  return (
    <Screen
      title="Security"
      subtitle={showOverview ? 'Gate overview and visitor log' : 'Gate log and visitor check-in'}
      scroll={false}
      contentPadded={false}
      headerRight={
        <View style={s.headerActions}>
          <SettingsButton />
          <Button
            label="New entry"
            iconLeft="add"
            size="sm"
            onPress={() => router.push('/gate/new')}
          />
        </View>
      }
    >
      {showOverview ? (
        <View style={s.switcher}>
          <Segmented<SecurityView>
            value={view}
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'gate', label: 'Gate log' },
              { value: 'vehicles', label: 'Vehicle plan' },
            ]}
            onChange={setManualView}
          />
        </View>
      ) : null}
      {!showOverview ? (
        <View style={s.switcher}>
          <Segmented<SecurityView>
            value={view === 'vehicles' ? 'vehicles' : 'gate'}
            options={[
              { value: 'gate', label: 'Gate log' },
              { value: 'vehicles', label: 'Vehicle plan' },
            ]}
            onChange={setManualView}
          />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        {view === 'vehicles' ? (
          <VehiclePlanView />
        ) : view === 'overview' && showOverview ? (
          <SecurityOverviewScreen embedded onOpenGate={() => setManualView('gate')} />
        ) : (
          <GateLogScreen embedded />
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switcher: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
});
