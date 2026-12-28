import { clamp } from '../core/math';

/** What reaches somebody of a sound that is made somewhere on the table: how loud, from which side, and how dull. */

export interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Where somebody listens, on the table and above it, and which way their right is. */
export interface Ears {
  at: Spot;
  right: Spot;
}

export interface Heard {
  /** How loud it still is, from 0 to 1. */
  gain: number;
  /** From -1, all of it on the left, to 1. */
  pan: number;
  /** Hz above which hardly anything of it is left: far things sound dull. */
  dull: number;
}

/**
 * The camera has a long lens and stands far back, but whoever looks at a thing
 * that fills the picture means to be near it. So they listen from this part of
 * the way that the camera is off, on the line from what they look at.
 */
const LEAN_IN = 0.3;

export const leanIn = (camera: Spot, target: Spot): Spot => ({
  x: target.x + (camera.x - target.x) * LEAN_IN,
  y: target.y + (camera.y - target.y) * LEAN_IN,
  z: target.z + (camera.z - target.z) * LEAN_IN,
});

/** At this distance a sound has lost half of its loudness. Around a real train it falls away faster, but there it has not a whole table to be heard across. */
const HALF = 260;
/** In so many millimetres the highest pitch that is still heard comes down to a third, and it stops at a lowest. */
const DULLING = 1150;
const CLEAR = 17000;
const DULLEST = 1300;
/** How far to one side a sound can seem to be, so that the other ear is never without it. */
const WIDEST = 0.8;

export function hear({ at, right }: Ears, spot: Spot): Heard {
  const [dx, dy, dz] = [spot.x - at.x, spot.y - at.y, spot.z - at.z];
  const far = Math.hypot(dx, dy, dz);
  // right beside a thing there is no saying which side it is on
  const side = (dx * right.x + dy * right.y + dz * right.z) / Math.hypot(far, 60);
  return {
    gain: HALF / (HALF + far),
    pan: clamp(side, -1, 1) * WIDEST,
    dull: DULLEST + CLEAR * Math.exp(-far / DULLING),
  };
}

/** Several sounds of the same sort in different places, heard as one: as loud as all of them, from where the loudest are. */
export function hearAll(ears: Ears, spots: readonly { spot: Spot; loud: number }[]): Heard {
  let [power, pan, dull] = [0, 0, 0];
  for (const { spot, loud } of spots) {
    const heard = hear(ears, spot);
    const weight = (heard.gain * loud) ** 2;
    power += weight;
    pan += heard.pan * weight;
    dull += heard.dull * weight;
  }
  return power ? { gain: Math.sqrt(power), pan: pan / power, dull: dull / power } : { gain: 0, pan: 0, dull: DULLEST };
}
