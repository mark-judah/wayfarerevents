import { PendingScreen } from '@/src/core/ui/PendingScreen';

/** Later-phase tabs stay reachable so the role's tab bar is complete. */
export function PayScreen() {
  return <PendingScreen feature="Pay" />;
}

export function OverviewScreen() {
  return <PendingScreen feature="Overview" />;
}
