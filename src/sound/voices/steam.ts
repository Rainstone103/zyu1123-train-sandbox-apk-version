import type { Doing } from './doing';
import { Hiss, type Part, type Way } from './nodes';

/** A steam engine: a beat for every time that one of its cylinders empties itself, four of them to a turn of the driving wheels. */

/** The valves are never set so well that the four beats would be alike. */
const UNEVEN = [1, 0.8, 0.92, 0.76];
/** Millimetres a second below which the cocks of the cylinders are open, to let the water out. The steam is seen there as well. */
const COCKS_OPEN = 34;
/** Seconds from one beat to the next above which they are long ones, and below which they are short. */
const SLOW = 0.55;
const FAST = 0.2;
/** Seconds from one stroke of the pump to the next, how many of them there are when much air has been used, and how many now and then. */
const STROKE = 0.68;
const REFILL = 14;
const TOP_UP = 3;

/** The beats that a train has come over in its last step: which of the four each of them was, and when it came, as a part of the step. */
export function beatsOf(travelled: number, moved: number, beat: number): { which: number; when: number }[] {
  if (!moved) return [];
  const [from, to] = [(travelled - moved) / beat, travelled / beat];
  const beats: { which: number; when: number }[] = [];
  const add = (n: number): number => beats.push({ which: ((n % 4) + 4) % 4, when: (n - from) / (to - from) });
  if (to > from) for (let n = Math.floor(from) + 1; n <= to; n++) add(n);
  else for (let n = Math.ceil(from) - 1; n >= to; n--) add(n);
  return beats;
}

export class Steaming implements Part {
  private readonly boiler: Hiss;
  /** Seconds until the pump for the brakes has its next stroke, and how many it has left before it rests. */
  private wait = 2;
  private strokes = TOP_UP;

  constructor(
    private readonly beat: number,
    private readonly way: Way,
    /** When something is to be heard that came so far through the step, on the clock of the audio. */
    private readonly at: (when: number) => number,
  ) {
    this.boiler = new Hiss(way, 'steam');
  }

  step(doing: Doing, now: number): void {
    const { dt, moved, travelled, effort, pace, standing } = doing;
    const { way, beat } = this;
    this.boiler.play({ loud: 0.022 + 0.03 * Math.max(effort, 0), bright: 9000 }, now);

    const speed = dt ? Math.abs(moved) / dt : 0;
    const every = beat / Math.max(speed, 1);
    for (const { which, when } of beatsOf(travelled, moved, beat)) {
      const at = this.at(when);
      if (effort > 0.02) {
        way.play(every > SLOW ? 'slowBeat' : every > FAST ? 'beat' : 'fastBeat', { at, gain: UNEVEN[which] * (0.7 + 1.5 * effort) });
        if (speed < COCKS_OPEN) way.play('cock', { at, gain: 0.28 });
      } else if (which % 2 === 0) way.play('rods', { at, gain: 0.16 + 0.2 * pace });
    }

    // braking has taken much of the air
    if (standing && standing <= dt) this.strokes = REFILL;
    this.wait -= dt;
    if (this.wait > 0) return;
    way.play('pump', { gain: 0.24 });
    this.strokes--;
    this.wait = STROKE;
    if (this.strokes > 0) return;
    this.strokes = TOP_UP;
    this.wait = 5 + 9 * Math.random();
  }

  stop(): void {
    this.boiler.stop();
  }
}
