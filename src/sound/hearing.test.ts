import { describe, expect, it } from 'vitest';
import { type Ears, hear, hearAll, leanIn } from './hearing';

/** Somebody at the near side of the table who looks across it. */
const ears: Ears = { at: { x: 0, y: -400, z: 200 }, right: { x: 1, y: 0, z: 0 } };
const at = (x: number, y = 0, z = 0) => ({ x, y, z });

describe('what reaches the listener', () => {
  it('is softer and duller the further off it is', () => {
    const [near, far] = [hear(ears, at(0, -200)), hear(ears, at(0, 600))];
    expect(near.gain).toBeGreaterThan(1.5 * far.gain);
    expect(near.dull).toBeGreaterThan(1.5 * far.dull);
    expect(hear(ears, ears.at).gain).toBe(1);
  });

  it('comes from the side that it is on, but never to one ear only', () => {
    expect(hear(ears, at(0)).pan).toBe(0);
    expect(hear(ears, at(-300)).pan).toBeCloseTo(-hear(ears, at(300)).pan);
    expect(hear(ears, at(5000, -400, 200)).pan).toBeGreaterThan(0.7);
    expect(hear(ears, at(5000, -400, 200)).pan).toBeLessThan(0.9);
  });

  it('is as loud as all the parts of it together, and is where the loudest of them is', () => {
    const one = hear(ears, at(100));
    const two = hearAll(ears, [{ spot: at(100), loud: 1 }, { spot: at(100), loud: 1 }]);
    expect(two.gain).toBeCloseTo(one.gain * Math.SQRT2);
    expect(two.pan).toBeCloseTo(one.pan);
    expect(hearAll(ears, [{ spot: at(-900), loud: 0.2 }, { spot: at(100), loud: 1 }]).pan).toBeGreaterThan(0);
    expect(hearAll(ears, []).gain).toBe(0);
  });

  it('is heard from near the thing that is looked at', () => {
    const spot = leanIn(at(0, -2000, 1500), at(0, 0, 0));
    expect(Math.hypot(spot.x, spot.y, spot.z)).toBeLessThan(0.4 * Math.hypot(2000, 1500));
  });
});
