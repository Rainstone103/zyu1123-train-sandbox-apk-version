import { DEG, type Pose, clamp, normAngle, pose } from './math';

/**
 * The centre line of one way through a piece of track: straight lines and
 * arcs of circles, laid end to end so that each runs on into the next.
 */

/** A stretch of a path that has the same curvature all along. */
export interface Bend {
  /** Where on the path it begins. */
  from: number;
  len: number;
  /** Pose at its beginning, in the piece's own frame, heading along the path. */
  start: Pose;
  /** Signed curvature in 1/mm: 0 is straight, positive bends to the left. */
  k: number;
}

export interface PathDef {
  /** Port at s = 0. */
  a: number;
  /** Port at s = len, or NO_PORT where the line ends. */
  b: number;
  bends: readonly Bend[];
  len: number;
  /** Rise per millimetre travelled, on a slope. */
  grade: number;
}

/** What a path runs to when there is nothing beyond it but the buffers. */
export const NO_PORT = -1;

/** What a path is laid from: a straight of so many millimetres, or an arc by its radius and the degrees it turns, to the right if they are negative. */
export type Part = number | readonly [radius: number, degrees: number];

/** The pose `s` millimetres into a stretch, as if it lay level. */
function along({ start: { x, y, z, h }, k }: Bend, s: number): Pose {
  if (k === 0) return { x: x + s * Math.cos(h), y: y + s * Math.sin(h), z, h };
  const h1 = h + k * s;
  return { x: x + (Math.sin(h1) - Math.sin(h)) / k, y: y - (Math.cos(h1) - Math.cos(h)) / k, z, h: h1 };
}

/** A path from port `a` to port `b`, laid from `start` on. */
export function layPath(a: number, b: number, parts: readonly Part[], start = pose()): PathDef {
  const bends: Bend[] = [];
  let [from, at] = [0, start];
  for (const part of parts) {
    const bend: Bend =
      typeof part === 'number'
        ? { from, len: part, start: at, k: 0 }
        : { from, len: part[0] * Math.abs(part[1]) * DEG, start: at, k: Math.sign(part[1]) / part[0] };
    bends.push(bend);
    from += bend.len;
    at = along(bend, bend.len);
  }
  return { a, b, bends, len: from, grade: 0 };
}

/** The stretch that a spot on a path belongs to. */
function bendAt({ bends }: PathDef, s: number): Bend {
  let i = bends.length - 1;
  while (i && s < bends[i].from) i--;
  return bends[i];
}

/** Pose at distance `s` along a path, in the piece's own frame, facing along the path. */
export function pathPoseAt(path: PathDef, s: number): Pose {
  const bend = bendAt(path, s);
  const at = along(bend, s - bend.from);
  at.z += path.grade * s;
  return at;
}

/** Signed curvature at distance `s` along a path. */
export const curvatureAt = (path: PathDef, s: number): number => bendAt(path, s).k;

export const isStraight = ({ bends }: PathDef): boolean => bends.every(({ k }) => k === 0);

/** The radius of the tightest arc on a path. */
export const tightest = ({ bends }: PathDef): number => Math.min(...bends.map(({ k }) => (k ? 1 / Math.abs(k) : Infinity)));

/** How far into a stretch the spot nearest to a point is, no nearer to its beginning than `lo` and no further than `hi`. */
function nearestIn({ start: { x: x0, y: y0, h }, k }: Bend, qx: number, qy: number, lo: number, hi: number): number {
  if (k === 0) return clamp((qx - x0) * Math.cos(h) + (qy - y0) * Math.sin(h), lo, hi);
  const r = 1 / k; // signed: the centre is to the left when positive
  const cx = x0 - r * Math.sin(h);
  const cy = y0 + r * Math.cos(h);
  const swept = normAngle(Math.atan2(qy - cy, qx - cx) - Math.atan2(y0 - cy, x0 - cx)) * Math.sign(r);
  return clamp(swept * Math.abs(r), lo, hi);
}

/** The spot on a path nearest to a point in the frame of its piece. It can be kept to the part of the path from `from` to `to`. */
export function nearestOnPath(path: PathDef, qx: number, qy: number, from = 0, to = path.len): { s: number; dist: number } {
  let best = { s: from, dist: Infinity };
  const last = path.bends.length - 1;
  path.bends.forEach((bend, i) => {
    // rounding must not leave out the ends of the path
    const lo = i ? Math.max(from - bend.from, 0) : from;
    const hi = i < last ? Math.min(to - bend.from, bend.len) : to - bend.from;
    if (lo > hi) return;
    const s = nearestIn(bend, qx, qy, lo, hi);
    const p = along(bend, s);
    const dist = Math.hypot(qx - p.x, qy - p.y);
    if (dist < best.dist) best = { s: bend.from + s, dist };
  });
  return best;
}
