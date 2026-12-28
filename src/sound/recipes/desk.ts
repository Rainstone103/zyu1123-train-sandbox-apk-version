import type { Tape } from '../tape';
import type { Recipe } from './recipe';

/** What the panels sound like, which are paper and wood: soft, short and all of a kind. */

/** Paper that slides over paper: not an even noise, but one full of small crackles. */
function rustle(t: Tape, at: number, seconds: number, gain: number, rising: boolean): Tape {
  const grains = Math.round(seconds * 110);
  for (let i = 0; i < grains; i++) {
    const part = (i + t.roll()) / grains;
    const swell = Math.sin(Math.PI * (rising ? part ** 0.7 : part ** 1.4));
    t.burst(at + part * seconds, [t.between(900, 2400), t.between(4500, 9000)], { rise: 0.004, fall: t.between(0.004, 0.012) }, gain * swell * t.between(0.25, 1));
  }
  return t;
}

export const DESK_SOUNDS = {
  /** Any button. */
  press: { seconds: 0.07, takes: 3, make: (t) => void t.ring(0, [[t.near(640, 0.04), 0.007, 0.8], [t.near(1450, 0.04), 0.004, 0.5], [2450, 0.0025, 0.25]]).burst(0, [900, 4200], { fall: 0.0012 }, 0.12) },
  /** A layout is put away, and gets a stamp like those that there are at stations. */
  stamp: { seconds: 0.4, takes: 2, make: (t) => void t.burst(0, [600, 3800], { rise: 0.012, fall: 0.01 }, 0.16).ring(0.045, [[t.near(126, 0.03), 0.036, 1], [214, 0.026, 0.7], [388, 0.014, 0.4], [905, 0.006, 0.25]]).burst(0.045, [220, 2400], { fall: 0.005 }, 0.35).burst(0.19, [1400, 6200], { rise: 0.02, fall: 0.012 }, 0.07) },
  /** The dial goes from one notch to the next. */
  notch: { seconds: 0.05, takes: 4, make: (t) => void t.ring(0, [[t.near(1180, 0.03), 0.004, 0.7], [t.near(2320, 0.03), 0.003, 0.6], [3900, 0.0018, 0.3]]).burst(0, [2000, 8000], { fall: 0.0008 }, 0.2) },
  /** The switch for the direction goes over, or the dial comes home to nought. */
  lever: { seconds: 0.16, takes: 2, make: (t) => void t.ring(0, [[t.near(420, 0.04), 0.016, 0.7], [980, 0.008, 0.6], [1870, 0.005, 0.4]]).burst(0, [1200, 6000], { fall: 0.0016 }, 0.25).ring(0.034, [[510, 0.012, 0.4], [1240, 0.006, 0.3]]) },
  /** A drawer slides out, and in again. */
  open: { seconds: 0.36, takes: 2, make: (t) => void rustle(t, 0, 0.27, 0.5, true) },
  close: { seconds: 0.3, takes: 2, make: (t) => void rustle(t, 0, 0.2, 0.42, false).ring(0.2, [[210, 0.014, 0.35], [330, 0.01, 0.2]]) },
  /** From building to running, and back: a sheet is turned over. */
  page: { seconds: 0.5, takes: 2, make: (t) => void rustle(rustle(t, 0, 0.16, 0.36, true), 0.17, 0.22, 0.52, false) },
  /** A coat of paint: a brush goes over it once. */
  brush: { seconds: 0.3, takes: 3, make: (t) => void t.burst(0, [700, 5200], { rise: 0.05, fall: 0.03 }, 0.35).burst(0.07, [1300, 7000], { rise: 0.04, fall: 0.03 }, 0.3) },
} satisfies Record<string, Recipe>;
