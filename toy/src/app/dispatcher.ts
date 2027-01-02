import { create } from 'zustand';
import type { DispatchPlanData, DispatcherData } from '../core/layout';

/** The dispatcher mod: names of platforms and tracks, and what each train is to do. */

export type StopAction = 'stop' | 'turnback' | 'shed';

export interface DispatchStop {
  platformId: string;
  /** Seconds to stand at the platform. */
  dwell: number;
  /** What happens after standing there. */
  action: StopAction;
}

export interface DispatchPlan {
  stops: DispatchStop[];
}

export interface DispatchName {
  station: string;
  code: string;
  track: string;
}

export interface DispatchStored {
  id: string;
  type: string;
  plan: DispatchPlan;
}

interface DispatcherState {
  names: Record<string, DispatchName>;
  plans: Record<number, DispatchPlan>;
  stored: DispatchStored[];
  running: boolean;
  open: boolean;
  setName(id: string, patch: Partial<DispatchName>): void;
  setPlan(id: number, plan: DispatchPlan): void;
  removePlan(id: number): void;
  setRunning(running: boolean): void;
  setOpen(open: boolean): void;
  putInShed(id: number, type: string): void;
  takeFromShed(id: string): DispatchStored | null;
  snapshot(): DispatcherData;
  load(data?: DispatcherData): void;
  clear(): void;
}

let nextStored = 1;

export const useDispatcher = create<DispatcherState>()((set, get) => ({
  names: {},
  plans: {},
  stored: [],
  running: false,
  open: false,
  setName: (id, patch) => set((s) => {
    const old = s.names[id] ?? { station: '', code: '', track: '' };
    return { names: { ...s.names, [id]: { station: patch.station ?? old.station, code: patch.code ?? old.code, track: patch.track ?? old.track } } };
  }),
  setPlan: (id, plan) => set((s) => ({ plans: { ...s.plans, [id]: plan } })),
  removePlan: (id) =>
    set((s) => {
      const plans = { ...s.plans };
      delete plans[id];
      return { plans };
    }),
  setRunning: (running) => set({ running }),
  setOpen: (open) => set({ open }),
  putInShed: (id, type) => {
    const plan = get().plans[id];
    if (!plan) return;
    const plans = { ...get().plans };
    delete plans[id];
    set({ plans, stored: [...get().stored, { id: `stored:${nextStored++}`, type, plan }] });
  },
  takeFromShed: (id) => {
    const one = get().stored.find((item) => item.id === id) ?? null;
    if (one) set((s) => ({ stored: s.stored.filter((item) => item.id !== id) }));
    return one;
  },
  snapshot: () => {
    const plans: Record<string, DispatchPlanData> = {};
    for (const [id, plan] of Object.entries(get().plans)) plans[id] = plan;
    return { names: get().names, plans, stored: get().stored };
  },
  load: (data) => {
    const plans: Record<number, DispatchPlan> = {};
    for (const [id, plan] of Object.entries(data?.plans ?? {})) {
      const number = Number(id);
      if (Number.isInteger(number)) plans[number] = plan;
    }
    set({ names: data?.names ?? {}, plans, stored: data?.stored ?? [], running: false });
  },
  clear: () => set({ names: {}, plans: {}, stored: [], running: false }),
}));
