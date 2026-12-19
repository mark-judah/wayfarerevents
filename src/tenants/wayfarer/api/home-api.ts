import { callScript } from '@/src/core/api/script-result';

export type HomeStats = {
  date: string;
  enquiries: {
    total: number;
    open: number;
    withProject: number;
    withOrder: number;
    withQuotation: number;
    estimatedValue: number;
  };
  casuals: {
    total: number;
    withEvent: number;
    withoutEvent: number;
  };
  attendance: {
    present: number;
    half: number;
    absent: number;
    marked: number;
    unmarked: number;
    crewToday: number;
    people?: {
      employee: string;
      name: string;
      status: string;
      shift: string;
      eventId: string | null;
      eventName: string | null;
    }[];
  };
  gate: {
    in: number;
    out: number;
    total: number;
    onSite: number;
  };
};

export async function fetchHomeStats(): Promise<HomeStats> {
  const payload = await callScript<HomeStats>({
    method: 'GET',
    url: '/api/method/getHomeStats',
  });
  return payload.data;
}
