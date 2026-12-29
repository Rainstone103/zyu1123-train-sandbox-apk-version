import { create } from 'zustand';
import { Pace } from './pace';

/** What has been learnt about this computer is kept, and the next time starts with it. */
const KEY = 'train-sandbox:pace';

function restore(): number | undefined {
  try {
    return Number(localStorage.getItem(KEY)) || undefined;
  } catch {
    return undefined;
  }
}

function keep(trust: number): void {
  try {
    localStorage.setItem(KEY, trust.toPrecision(3));
  } catch {
    // not kept, then
  }
}

interface Pacing {
  pace: Pace;
  /** How finely the scene is drawn at the moment. */
  fineness: number;
  /** Take over what the pace has come to. */
  settle(): void;
}

export const usePace = create<Pacing>()((set, get) => {
  const pace = new Pace(restore());
  return {
    pace,
    fineness: pace.fineness,
    settle: () => {
      if (get().fineness === pace.fineness) return;
      set({ fineness: pace.fineness });
      keep(pace.trust);
    },
  };
});
