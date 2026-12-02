import { resetTenantState } from '@/src/composition/session-reset';
import { useDebugLogStore } from '@/src/core/debug/debugLogStore';
import { useAttendanceOverviewStore } from '@/src/tenants/wayfarer/state/attendance-overview-store';
import { useEventDetailStore } from '@/src/tenants/wayfarer/state/event-detail-store';
import { useEventsStore } from '@/src/tenants/wayfarer/state/events-store';
import { useMyClaimsStore } from '@/src/tenants/wayfarer/state/my-claims-store';
import { useMyWorkStore } from '@/src/tenants/wayfarer/state/my-work-store';
import { usePortfolioStore } from '@/src/tenants/wayfarer/state/portfolio-store';

describe('resetTenantState', () => {
  it('drops every tenant store so the next user never sees the last one\'s data', () => {
    useEventsStore.setState({ items: [{ id: 'A' } as never], status: 'Completed' });
    usePortfolioStore.setState({ items: [{ id: 'B' } as never] });
    useEventDetailStore.setState({ id: 'C', detail: { event: { id: 'C' } } as never });
    useMyWorkStore.setState({ data: { employee: { id: 'E' } } as never });
    useMyClaimsStore.setState({ data: { employee: { id: 'E' } } as never });
    useAttendanceOverviewStore.setState({ date: '2026-12-02', items: [{ event: { id: 'D' } } as never] });
    useDebugLogStore.getState().add({ kind: 'network', status: 'success', title: 'GET /listEvents' });

    resetTenantState();

    expect(useEventsStore.getState().items).toEqual([]);
    expect(useEventsStore.getState().status).toBe('All');
    expect(usePortfolioStore.getState().items).toEqual([]);
    expect(useEventDetailStore.getState().id).toBeNull();
    expect(useEventDetailStore.getState().detail).toBeNull();
    expect(useMyWorkStore.getState().data).toBeNull();
    expect(useMyClaimsStore.getState().data).toBeNull();
    expect(useAttendanceOverviewStore.getState().items).toEqual([]);
    expect(useAttendanceOverviewStore.getState().date).toBe('');
    expect(useDebugLogStore.getState().entries).toEqual([]);
  });
});
