import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { Segmented } from '@/src/core/ui/Segmented';
import { useAuthStore } from '@/src/core/auth/store';
import { spacing } from '@/src/core/theme';
import {
  canCreateEnquiries,
  canCreateEvents,
  canViewEnquiries,
  resolveRole,
} from '@/src/tenants/wayfarer/navigation';
import { EventListScreen } from '../events/EventListScreen';
import { EnquiryListScreen } from '../enquiries/EnquiryListScreen';
import { SettingsButton } from '../shared/HeaderIconButton';

type EventsView = 'events' | 'enquiries';

export function EventsHubScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const showEnquiries = canViewEnquiries(role);
  const [manualView, setManualView] = useState<EventsView | null>(null);
  const view: EventsView =
    manualView ?? (params.tab === 'enquiries' && showEnquiries ? 'enquiries' : 'events');

  const action =
    view === 'events' && canCreateEvents(role) ? (
      <Button
        label="New event"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/event/new')}
      />
    ) : view === 'enquiries' && canCreateEnquiries(role) ? (
      <Button
        label="New enquiry"
        iconLeft="add"
        size="sm"
        onPress={() => router.push('/enquiry/new')}
      />
    ) : null;

  return (
    <Screen
      title="Events"
      subtitle="Events, enquiries and on-site work"
      scroll={false}
      contentPadded={false}
      headerRight={
        <View style={s.headerActions}>
          <SettingsButton />
          {action}
        </View>
      }
    >
      {showEnquiries ? (
        <View style={s.switcher}>
          <Segmented<EventsView>
            value={view}
            options={[
              { value: 'events', label: 'Events' },
              { value: 'enquiries', label: 'Enquiries' },
            ]}
            onChange={setManualView}
          />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        {view === 'enquiries' && showEnquiries ? (
          <EnquiryListScreen embedded />
        ) : (
          <EventListScreen embedded />
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switcher: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
});
