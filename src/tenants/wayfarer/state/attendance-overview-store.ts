import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import {
  fetchAttendanceOverview,
  type AttendanceOverviewItem,
  type AttendanceSummary,
} from '@/src/tenants/wayfarer/api/attendance-api';

let requestSeq = 0;

const EMPTY_SUMMARY: AttendanceSummary = { present: 0, half: 0, absent: 0, unmarked: 0 };

type AttendanceOverviewState = {
  date: string;
  items: AttendanceOverviewItem[];
  summary: AttendanceSummary;
  loading: boolean;
  error: string | null;

  load: (date: string) => Promise<void>;
  refresh: () => Promise<void>;
  reset: () => void;
};

async function handleFailure(
  err: unknown,
  set: (partial: Partial<AttendanceOverviewState>) => void,
  reset: () => void,
): Promise<void> {
  const http = mapAxiosError(err);
  if (await isSessionExpired(http.status)) {
    reset();
    await useAuthStore.getState().logout();
    return;
  }
  set({ loading: false, error: http.message });
}

export const useAttendanceOverviewStore = create<AttendanceOverviewState>((set, get) => ({
  date: '',
  items: [],
  summary: EMPTY_SUMMARY,
  loading: false,
  error: null,

  load: async (date) => {
    const seq = ++requestSeq;
    const sameDate = get().date === date;
    set({
      date,
      items: sameDate ? get().items : [],
      summary: sameDate ? get().summary : EMPTY_SUMMARY,
      loading: true,
      error: null,
    });
    try {
      const data = await fetchAttendanceOverview(date);
      if (seq !== requestSeq) return;
      set({
        items: data.events,
        summary: data.summary,
        loading: false,
        error: null,
      });
    } catch (err) {
      if (seq !== requestSeq) return;
      await handleFailure(err, set, get().reset);
    }
  },

  refresh: async () => {
    const { date } = get();
    if (!date) return;
    const seq = ++requestSeq;
    set({ loading: true, error: null });
    try {
      const data = await fetchAttendanceOverview(date);
      if (seq !== requestSeq) return;
      set({
        items: data.events,
        summary: data.summary,
        loading: false,
        error: null,
      });
    } catch (err) {
      if (seq !== requestSeq) return;
      await handleFailure(err, set, get().reset);
    }
  },

  reset: () => {
    requestSeq += 1;
    set({
      date: '',
      items: [],
      summary: EMPTY_SUMMARY,
      loading: false,
      error: null,
    });
  },
}));
