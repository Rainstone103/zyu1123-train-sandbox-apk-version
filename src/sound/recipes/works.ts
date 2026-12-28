import type { Mode, Tape } from '../tape';
import { type Recipe, sized } from './recipe';

/** What the works of an engine or a motor car do beat by beat: steam in cylinders, rods, pumps and heavy switches. */

const RODS: Mode[] = [
  [610, 0.05, 0.5],
  [1130, 0.07, 0.6],
  [1790, 0.06, 0.45],
  [2740, 0.045, 0.3],
  [4150, 0.03, 0.15],
];

/** A cylinder empties itself up the chimney: a push that is felt, and the roar that goes with it for as long as the valve is open. */
const exhaust = (t: Tape, rise: number, hold: number, fall: number): Tape =>
  t
    .ring(rise * 0.6, [[t.near(74, 0.06), 0.034 + 0.2 * hold, 1], [t.near(121, 0.06), 0.024 + 0.15 * hold, 0.7]], 0.3)
    .burst(0, [110, 900], { rise, hold, fall }, 0.3)
    .burst(0, [600, 2600], { rise: rise * 0.8, hold: hold * 0.9, fall: fall * 0.8 }, 0.17)
    .burst(0, [2200, 8000], { rise: rise * 0.7, hold: hold * 0.8, fall: fall * 0.7 }, 0.06);

export const WORK_SOUNDS = {
  /** One beat of an engine: while it crawls, when it has got going, and at speed. The slow ones are as long as those that were measured. */
  slowBeat: { seconds: 1.4, takes: 4, make: (t) => void exhaust(t, 0.13, t.between(0.15, 0.2), t.between(0.11, 0.14)) },
  beat: { seconds: 0.75, takes: 6, make: (t) => void exhaust(t, 0.035, t.between(0.06, 0.09), t.between(0.065, 0.08)) },
  fastBeat: { seconds: 0.45, takes: 8, make: (t) => void exhaust(t, 0.008, 0.02, t.between(0.042, 0.055)) },
  /** A blast from the cocks that drain the cylinders. */
  cock: { seconds: 0.7, takes: 4, make: (t) => void t.burst(0, [1500, 5400], { rise: 0.03, hold: 0.1, fall: 0.07 }, 0.4).burst(0, [4000, 14000], { rise: 0.03, hold: 0.1, fall: 0.07 }, 0.5) },
  /** One stroke of the pump for the brakes, which has a cylinder of its own: it knocks, hisses, and knocks again at the other end. */
  pump: {
    seconds: 0.6,
    takes: 3,
    make: (t) => {
      const knock: Mode[] = [[128, 0.022, 1], [251, 0.016, 0.6], [690, 0.01, 0.4], [1420, 0.008, 0.25]];
      t.burst(0, [2800, 9500], { rise: 0.03, hold: 0.33, fall: 0.012 }, 0.2).burst(0, [500, 1900], { rise: 0.03, hold: 0.3, fall: 0.014 }, 0.07);
      t.ring(0.02, sized(t, knock), 0.55).ring(0.35, sized(t, knock, 1.1), 0.3);
    },
  },
  /** The rods, when no steam holds them tight. */
  rods: { seconds: 0.5, takes: 6, make: (t) => void t.ring(0, sized(t, RODS, 1, 0.06), 0.5).burst(0, [600, 5000], { fall: 0.004 }, 0.3).ring(0.022, sized(t, RODS, 1.1, 0.06), 0.2) },
  /** A heavy switch under the floor of a motor car goes over to the next resistance. */
  contactor: { seconds: 0.26, takes: 5, make: (t) => void t.ring(0, sized(t, [[142, 0.022, 0.8], [287, 0.016, 0.9], [548, 0.012, 0.7], [1090, 0.007, 0.5], [2130, 0.004, 0.3]]), 0.7).burst(0, [400, 3600], { fall: 0.0025 }, 0.35) },
} satisfies Record<string, Recipe>;
