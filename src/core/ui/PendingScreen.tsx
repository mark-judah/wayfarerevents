import { Screen } from './Screen';
import { EmptyState } from './EmptyState';

type Props = { feature: string };

/** Shown by serverScreen when the site has no method for a screen. */
export function PendingScreen({ feature }: Props) {
  return (
    <Screen title={feature}>
      <EmptyState
        icon="construct-outline"
        title="Coming soon"
        body="This part of the field app is not connected to the server yet."
      />
    </Screen>
  );
}
