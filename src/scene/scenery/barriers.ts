import type { LevelCrossing } from '../../core/crossings';
import { Crowd, type Placed } from '../drawing/crowd';
import { atHome, tracksOf } from './looks';
import { armAt, armsOf, barrier, lampsOf, lens, shine } from './models/crossing';

/**
 * What moves on the level crossings. First the lamps blink and the bell rings
 * by themselves. Then the arms come down that bar the way on to the track, and
 * those that bar the way off it a little later, so that nobody is shut in.
 */

/** Seconds that the lamps go by themselves, that the second pair of arms waits for the first, that an arm takes to come down, and to go up again. */
const [ALONE, LATER, FALL, RISE] = [0.8, 0.7, 1.5, 1.5];
/** After so long all of it is done. */
const DONE = ALONE + LATER + FALL;
/** Seconds after which one lamp goes out and the other one is lit. */
export const BLINK = 0.6;

/** How long a crossing has been closed, and how far down its arms are: those that bar the way on to the track, and the others. */
interface Working {
  since: number;
  entry: number;
  exit: number;
}

/** An arm starts gently, and is caught before it hits its rest. */
const eased = (down: number): number => down * down * (3 - 2 * down);

export class Barriers {
  readonly crowd = new Crowd();
  private readonly working = new Map<string, Working>();

  /** Go on by `dt` seconds, the clock being at `now`, and show it. Returns whether anything is still to move. */
  step(crossings: readonly LevelCrossing[], closed: readonly string[], dt: number, now: number): boolean {
    let moving = false;
    for (const id of this.working.keys()) if (!crossings.some(({ item }) => item.id === id)) this.working.delete(id);
    const things: Placed[] = [];
    for (const { item: { id, kind, pose } } of crossings) {
      const shut = closed.includes(id);
      let own = this.working.get(id);
      // one that nobody has seen before has been like this for a while
      if (!own) this.working.set(id, (own = shut ? { since: DONE, entry: 1, exit: 1 } : { since: 0, entry: 0, exit: 0 }));
      if (shut) {
        own.since = Math.min(own.since + dt, DONE);
        if (own.since > ALONE) own.entry = Math.min(own.entry + dt / FALL, 1);
        if (own.since > ALONE + LATER) own.exit = Math.min(own.exit + dt / FALL, 1);
      } else {
        own.since = 0;
        own.entry = Math.max(own.entry - dt / RISE, 0);
        own.exit = Math.max(own.exit - dt / RISE, 0);
      }
      moving ||= shut ? own.since < DONE || own.entry < 1 || own.exit < 1 : own.entry > 0 || own.exit > 0;

      const tracks = tracksOf(kind);
      const { entry, exit } = own;
      atHome(kind, () => {
        for (const arm of armsOf(tracks)) things.push({ id, model: barrier(), pose, fit: armAt(arm, eased(arm.entry ? entry : exit)) });
      });
      if (!shut) continue;
      for (const fit of atHome(kind, () => lampsOf(tracks, Math.floor(now / BLINK) % 2 > 0))) things.push({ id, model: lens(), pose, fit, flat: true }, { id, model: shine(), pose, fit, flat: true });
    }
    this.crowd.show(things);
    return moving;
  }
}
