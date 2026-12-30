import { type Pose, compose, pose } from '../core/math';
import { type PathDef, pathPoseAt } from '../core/path';

const n = (v: number): string => v.toFixed(2);

/** The centre line of a path as SVG, for a piece lying at `at`. The layout has y up, the screen has y down. */
export function tracePath(path: PathDef, at: Pose = pose()): string {
  const spot = (s: number): string => {
    const { x, y } = compose(at, pathPoseAt(path, s));
    return `${n(x)} ${n(-y)}`;
  };
  const bends = path.bends.map(({ from, len, k }) => {
    const r = n(Math.abs(1 / k));
    return k ? `A${r} ${r} 0 0 ${k > 0 ? 0 : 1} ${spot(from + len)}` : `L${spot(from + len)}`;
  });
  return `M${spot(0)}${bends.join('')}`;
}
