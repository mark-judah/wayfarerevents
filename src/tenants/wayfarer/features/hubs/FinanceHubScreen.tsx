import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Segmented } from '@/src/core/ui/Segmented';
import { spacing } from '@/src/core/theme';
import { SalesScreen } from '../costs/SalesScreen';
import { CostsScreen } from '../costs/CostsScreen';
import { FinancePayScreen } from '../costs/FinancePayScreen';
import { SettingsButton } from '../shared/HeaderIconButton';

type FinanceView = 'sales' | 'costs' | 'payments';

export function FinanceHubScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [manual, setManual] = useState<{ view: FinanceView; param: string | undefined } | null>(
    null,
  );
  const paramView: FinanceView =
    params.tab === 'costs' || params.tab === 'payments' || params.tab === 'sales'
      ? params.tab
      : 'sales';
  // A deep link (for example Home's "Costs need attention" row) always wins;
  // a manual tap on the segment holds until the route parameter changes.
  const view = manual && manual.param === params.tab ? manual.view : paramView;

  return (
    <Screen
      title="Finance"
      subtitle="Sales, costs and payments"
      scroll={false}
      contentPadded={false}
      headerRight={<SettingsButton />}
    >
      <View style={s.switcher}>
        <Segmented<FinanceView>
          value={view}
          options={[
            { value: 'sales', label: 'Sales' },
            { value: 'costs', label: 'Costs' },
            { value: 'payments', label: 'Payments' },
          ]}
          onChange={(next) => setManual({ view: next, param: params.tab })}
        />
      </View>
      <View style={{ flex: 1 }}>
        {view === 'costs' ? (
          <CostsScreen embedded />
        ) : view === 'payments' ? (
          <FinancePayScreen embedded />
        ) : (
          <SalesScreen embedded />
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switcher: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
});
