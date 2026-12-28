import type { LevelCrossing } from '../core/crossings';
import { clamp } from '../core/math';
import { type Ears, type Spot, hear } from './hearing';
import type { Mixer } from './mixer';

/** The bells of the level crossings, which ring for as long as those are closed to the road. */

/** Strokes a minute. No two of them go quite together. */
const PACE = [126, 134] as const;
/** Seconds after which the barriers are down: from then on the bell is only for those who stand there. */
const DOWN = 3;
/** How loud it is before that, and afterwards. */
const [LOUD, SOFTLY] = [0.3, 0.13];
/** How high up its mast it hangs. */
const UP = 24;
/** The strokes are put in so many seconds ahead, and no more bells than this are heard at a time. */
const AHEAD = 0.2;
const MOST = 3;
/** What the windows of a train let through. */
const WINDOWS = { gain: 0.6, dull: 2800 };
/** Millimetres a second that a sound goes, at the size of the models. Whoever comes towards it hears it higher, though never by more than this. */
const SOUND = 340_000 / 150;
const SHARPEST = 0.12;

interface Ringing {
  /** When it began, and when its next stroke is due. */
  since: number;
  next: number;
}

export class Bells {
  private readonly ringing = new Map<string, Ringing>();
  private was: Spot | null = null;

  constructor(private readonly mixer: Pick<Mixer, 'play'>) {}

  /** Go on by `dt` seconds. Somebody who is `aboard` a train goes past the bells, and hears it. */
  step(crossings: readonly LevelCrossing[], closed: readonly string[], ears: Ears, aboard: boolean, dt: number, now: number): void {
    const { was, ringing } = this;
    this.was = aboard ? ears.at : null;
    for (const id of ringing.keys()) if (!closed.includes(id)) ringing.delete(id);
    const heard = crossings
      .filter(({ item }) => closed.includes(item.id))
      .map(({ item }) => {
        const spot = { ...item.pose, z: item.pose.z + UP };
        return { item, spot, heard: hear(ears, spot) };
      })
      .sort((a, b) => b.heard.gain - a.heard.gain);
    heard.forEach(({ item: { id, variant }, spot, heard }, i) => {
      let own = ringing.get(id);
      if (!own) ringing.set(id, (own = { since: now, next: now }));
      // it goes on by itself, whether anybody hears it or not
      own.next = Math.max(own.next, now);
      const every = 60 / (PACE[0] + (PACE[1] - PACE[0]) * variant);
      for (; own.next < now + AHEAD; own.next += every) {
        if (i >= MOST) continue;
        this.mixer.play('bell', 'world', {
          at: own.next,
          heard: aboard ? { ...heard, gain: heard.gain * WINDOWS.gain, dull: Math.min(heard.dull, WINDOWS.dull) } : heard,
          gain: own.next - own.since > DOWN ? SOFTLY : LOUD,
          rate: 0.99 + 0.02 * variant + (was && dt > 0 ? clamp(nearing(was, ears.at, spot) / dt / SOUND, -SHARPEST, SHARPEST) : 0),
        });
      }
    });
  }
}

/** By how much somebody has come nearer to a spot. */
const nearing = (from: Spot, to: Spot, spot: Spot): number => {
  const far = ({ x, y, z }: Spot): number => Math.hypot(x - spot.x, y - spot.y, z - spot.z);
  return far(from) - far(to);
};
