import { bar, box } from '../../../drawing/build';
import { type Half, M } from '../../kit';

/** The wheels of a wagon that has no bogies: each of its axles is held by what `sprung` draws. */
export const LONE_AXLE = { base: 0, wheel: 2.87, frame: 'none' } as const;

/**
 * What holds the axle at `u`: guards that hang from the floor on either side of
 * its box, and a stack of leaves on top of that, which carries the wagon by its ends.
 */
export function sprung(half: Half, u: number, floor: number): void {
  const [x, y, z] = [half.x(u), LONE_AXLE.wheel, 6.9];
  half.add(M.bogie, box(2.2, 2.2, 1.4, x, y, z), box(1.3, 1, 0.4, x, y, z + 0.85));
  [12.4, 9.4, 6.4].forEach((length, i) => half.add(M.bogie, box(length, 0.28, 0.9, x, y + 1.95 - i * 0.32, z)));
  for (const s of [-1, 1]) {
    half.add(M.bogie, bar([x + s * 1.6, y - 1.2, z - 0.6], [x + s * 1.6, floor, z - 0.6], 0.55), bar([x + s * 1.7, y - 1, z - 0.6], [x + s * 4.4, floor, z - 0.6], 0.5));
    half.add(M.bogie, bar([x + s * 6.1, y + 1.95, z], [x + s * 6.6, floor + 0.4, z], 0.45));
  }
  half.add(M.bogie, box(3.8, 0.4, 0.5, x, y - 1.35, z - 0.6));
}
