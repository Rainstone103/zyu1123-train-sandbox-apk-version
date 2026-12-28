import { normAngle } from './math';
import { type PathDef, nearestOnPath, pathPoseAt } from './path';
import type { PieceDef } from './pieces';

/** Rails that cross other rails: the frogs of points, and the middle of a crossing. */

/** From the middle of a track to the inside of either rail. */
const RAIL = 4.5;

export interface Frog {
  /** Where on the path it is. */
  s: number;
  /** Which rail of the path is crossed there: 1 is the left one, -1 the right one. */
  side: 1 | -1;
  /** The path that the other rail belongs to, as its place in the piece. */
  other: number;
  /** At what angle the two cross, in radians. */
  angle: number;
}

/** How far to the left of a path a point is, and beside which spot of it. Null if it is ahead of the path or behind it. */
function beside(path: PathDef, x: number, y: number): { s: number; left: number } | null {
  const { s, dist } = nearestOnPath(path, x, y);
  const at = pathPoseAt(path, s);
  const [dx, dy] = [x - at.x, y - at.y];
  if (Math.abs(dx * Math.cos(at.h) + dy * Math.sin(at.h)) > 0.01) return null;
  return { s, left: Math.sign(dy * Math.cos(at.h) - dx * Math.sin(at.h)) * dist };
}

/** Where one rail of a path crosses one rail of another. Rails that lie on each other, as where two ways part, do not cross. */
function meetings(path: PathDef, side: 1 | -1, other: PathDef, its: 1 | -1): { s: number; angle: number }[] {
  const found: { s: number; angle: number }[] = [];
  const steps = Math.ceil(path.len);
  let last: { s: number; off: number } | null = null;
  for (let i = 0; i <= steps; i++) {
    const s = (path.len * i) / steps;
    const { x, y, h } = pathPoseAt(path, s);
    const near = beside(other, x - side * RAIL * Math.sin(h), y + side * RAIL * Math.cos(h));
    if (!near) {
      last = null;
      continue;
    }
    const off = near.left - its * RAIL;
    if (Math.abs(off) < 1e-4) continue;
    if (last && last.off * off < 0) {
      found.push({ s: last.s + ((s - last.s) * last.off) / (last.off - off), angle: Math.abs(normAngle(h - pathPoseAt(other, near.s).h)) });
    }
    last = { s, off };
  }
  return found;
}

const SIDES = [1, -1] as const;
const known = new Map<string, Frog[][]>();

/** Where the rails of each path of a piece are crossed by those of its other paths, from the beginning of the path on. */
export function frogsOf({ id, paths }: PieceDef): Frog[][] {
  let frogs = known.get(id);
  if (!frogs) {
    frogs = paths.map((path, i) =>
      paths
        .flatMap((other, j) => (i === j ? [] : SIDES.flatMap((side) => SIDES.flatMap((its) => meetings(path, side, other, its).map((at): Frog => ({ ...at, side, other: j }))))))
        .sort((a, b) => a.s - b.s),
    );
    known.set(id, frogs);
  }
  return frogs;
}
