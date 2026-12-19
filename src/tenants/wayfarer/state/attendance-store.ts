import { create } from 'zustand';
import { mapAxiosError } from '@/src/core/api/client';
import { isSessionExpired } from '@/src/core/auth/repository';
import { useAuthStore } from '@/src/core/auth/store';
import {
  fetchEventAttendance,
  saveAttendance,
  type AttendanceCrew,
  type AttendanceEventInfo,
  type AttendanceShift,
  type AttendanceStatus,
  type AttendanceSummary,
} from '@/src/tenants/wayfarer/api/attendance-api';

let requestSeq = 0;

type AttendanceState = {
  eventId: string | null;
  event: AttendanceEventInfo | null;
  date: string;
  shift: AttendanceShift;
  crew: AttendanceCrew[];
  summary: AttendanceSummary;
  marks: Record<string, AttendanceStatus | null>;
  loading: boolean;
  saving: boolean;
  error: string | null;
  dirty: boolean;

  load: (eventId: string, date: string, shift?: AttendanceShift) => Promise<void>;
  setMark: (employee: string, status: AttendanceStatus) => void;
  setAllMarks: (status: AttendanceStatus) => void;
  save: () => Promise<{ ok: boolean; saved?: number; error?: string }>;
  reset: () => void;
};

const EMPTY_SUMMARY: AttendanceSummary = { present: 0, half: 0, absent: 0, unmarked: 0 };

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  eventId: null,
  event: null,
  date: '',
  shift: 'Day',
  crew: [],
  summary: EMPTY_SUMMARY,
  marks: {},
  loading: false,
  saving: false,
  error: null,
  dirty: false,

  load: async (eventId, date, shift = 'Day') => {
    const seq = ++requestSeq;
    const sameTarget = get().eventId === eventId && get().date === date;
    set({
      eventId,
      event: sameTarget ? get().event : null,
      date,
      shift,
      loading: true,
      error: null,
      dirty: false,
      crew: sameTarget ? get().crew : [],
      marks: sameTarget ? get().marks : {},
      summary: sameTarget ? get().summary : EMPTY_SUMMARY,
    });
    try {
      const data = await fetchEventAttendance(eventId, date, shift);
      if (seq !== requestSeq) return;
      const marks: Record<string, AttendanceStatus | null> = {};
      for (const member of data.crew) marks[member.employee] = member.status;
      set({
        event: data.event,
        crew: data.crew,
        summary: data.summary,
        marks,
        loading: false,
        error: null,
        dirty: false,
      });
    } catch (err) {
      if (seq !== requestSeq) return;
      const http = mapAxiosError(err);
      if (await isSessionExpired(http.status)) {
        get().reset();
        await useAuthStore.getState().logout();
        return;
      }
      set({ loading: false, error: http.message });
    }
  },

  setMark: (employee, status) => {
    set((state) => ({
      marks: { ...state.marks, [employee]: status },
      dirty: true,
    }));
  },

  setAllMarks: (status) => {
    set((state) => {
      const marks = { ...state.marks };
      for (const member of state.crew) {
        if (!member.conflictProject && member.hasPhoto !== false) {
          marks[member.employee] = status;
        }
      }
      return { marks, dirty: true };
    });
  },

  save: async () => {
    const { eventId, date, shift, crew, marks } = get();
    if (!eventId || !date) return { ok: false, error: 'Choose an event and date.' };

    const entries = [];
    const seen: Record<string, boolean> = {};
    for (const member of crew) {
      if (member.conflictProject || seen[member.employee]) continue;
      seen[member.employee] = true;
      const status = marks[member.employee];
      if (status) entries.push({ employee: member.employee, status });
    }
    if (entries.length === 0) return { ok: false, error: 'Mark at least one person.' };

    set({ saving: true, error: null });
    try {
      const result = await saveAttendance({ eventId, date, shift, entries });
      // Re-read so the summary and docstatus reflect what ERPNext stored.
      await get().load(eventId, date, shift);
      set({ saving: false });
      return { ok: true, saved: result.saved };
    } catch (err) {
      const http = mapAxiosError(err);
      if (await isSessionExpired(http.status)) {
        get().reset();
        await useAuthStore.getState().logout();
        return { ok: false, error: 'Session expired.' };
      }
      set({ saving: false, error: http.message });
      return { ok: false, error: http.message };
    }
  },

  reset: () => {
    requestSeq += 1;
    set({
      eventId: null,
      event: null,
      date: '',
      shift: 'Day',
      crew: [],
      summary: EMPTY_SUMMARY,
      marks: {},
      loading: false,
      saving: false,
      error: null,
      dirty: false,
    });
  },
}));
