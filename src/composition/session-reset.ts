import { useEffect } from 'react';
import { useAuthStore } from '@/src/core/auth/store';
import { useDebugLogStore } from '@/src/core/debug/debugLogStore';
import { useAttendanceOverviewStore } from '@/src/tenants/wayfarer/state/attendance-overview-store';
import { useAttendanceStore } from '@/src/tenants/wayfarer/state/attendance-store';
import { useCasualDetailStore } from '@/src/tenants/wayfarer/state/casual-detail-store';
import { useCasualsStore } from '@/src/tenants/wayfarer/state/casuals-store';
import { useContactsStore } from '@/src/tenants/wayfarer/state/contacts-store';
import { useGateStore } from '@/src/tenants/wayfarer/state/gate-store';
import { useHomeStatsStore } from '@/src/tenants/wayfarer/state/home-stats-store';
import { useMyClaimsStore } from '@/src/tenants/wayfarer/state/my-claims-store';
import { useMyWorkStore } from '@/src/tenants/wayfarer/state/my-work-store';
import { useEnquiriesStore } from '@/src/tenants/wayfarer/state/enquiries-store';
import { useEnquiryDetailStore } from '@/src/tenants/wayfarer/state/enquiry-detail-store';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';

/** Every tenant store belongs to the signed-in user. Clear them together, or a
 *  sign-out/sign-in can show the previous person's events for a render. */
export function resetTenantState(): void {
  useEventsStore.getState().reset();
  usePortfolioStore.getState().reset();
  useEventDetailStore.getState().reset();
  useEnquiriesStore.getState().reset();
  useEnquiryDetailStore.getState().reset();
  useCasualsStore.getState().reset();
  useContactsStore.getState().reset();
  useCasualDetailStore.getState().reset();
  useGateStore.getState().reset();
  useAttendanceStore.getState().reset();
  useAttendanceOverviewStore.getState().reset();
  useHomeStatsStore.getState().reset();
  useMyWorkStore.getState().reset();
  useMyClaimsStore.getState().reset();
  // The request log holds responses (event money included); it belongs to the
  // person who was signed in, not to the next person on the device.
  useDebugLogStore.getState().clear();
}

/** Called once by the root layout: resets tenant state when the session ends,
 *  whichever path ended it (sign-out, 401, 403 validation). */
export function useSessionReset(): void {
  const hydrated = useAuthStore((s) => s.hydrated);
  const hasSession = useAuthStore((s) => s.hasSession);

  useEffect(() => {
    if (hydrated && !hasSession) resetTenantState();
  }, [hydrated, hasSession]);
}
