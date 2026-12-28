import { describe, expect, it } from 'vitest';
import type { LevelCrossing } from '../core/crossings';
import { pose } from '../core/math';
import { Bells } from './bells';
import type { Ears } from './hearing';
import type { Play } from './mixer';

const crossing = (id: string, x: number, variant = 0.5): LevelCrossing => ({ item: { id, kind: 'crossing', pose: pose(x, 0), variant }, rails: [] });
const ears = (x: number): Ears => ({ at: { x, y: -300, z: 100 }, right: { x: 1, y: 0, z: 0 } });

/** Let bells ring for so many seconds, and note every stroke. */
function ring(seconds: number, crossings: LevelCrossing[], closed: (time: number) => string[], where: (time: number) => Ears = () => ears(0), aboard = false): Required<Pick<Play, 'at' | 'gain' | 'rate'>>[] {
  const strokes: Required<Pick<Play, 'at' | 'gain' | 'rate'>>[] = [];
  const bells = new Bells({ play: (_, __, { at = 0, gain = 1, rate = 1 } = {}) => void strokes.push({ at, gain, rate }) });
  for (let time = 0; time < seconds; time += 0.05) bells.step(crossings, closed(time), where(time), aboard, 0.05, time);
  return strokes;
}

describe('the bell of a level crossing', () => {
  it('strikes evenly, a hundred and thirty times a minute, and stops when the road is open again', () => {
    const strokes = ring(30, [crossing('a', 0)], (time) => (time < 20 ? ['a'] : []));
    expect(strokes.length).toBeCloseTo((20 / 60) * 130, -0.5);
    strokes.slice(1).forEach(({ at }, i) => expect(at - strokes[i].at).toBeCloseTo(60 / 130, 6));
    expect(strokes.at(-1)!.at).toBeLessThan(20.3);
  });

  it('is softer once the barriers are down', () => {
    const strokes = ring(10, [crossing('a', 0)], () => ['a']);
    expect(strokes[0].gain).toBeGreaterThan(2 * strokes.at(-1)!.gain);
  });

  it('sounds higher to whoever comes nearer in a train, and lower once they have passed', () => {
    const strokes = ring(8, [crossing('a', 0)], () => ['a'], (time) => ({ ...ears(-800 + 200 * time), at: { x: -800 + 200 * time, y: -20, z: 30 } }), true);
    const [first, last] = [strokes[2], strokes.at(-1)!];
    expect(first.rate).toBeGreaterThan(1.07);
    expect(last.rate).toBeLessThan(0.93);
    // and at the table nobody goes anywhere, however the picture is moved
    for (const { rate } of ring(4, [crossing('a', 0)], () => ['a'], (time) => ears(-800 + 200 * time))) expect(rate).toBeCloseTo(1, 6);
  });

  it('is not lost in many others, for only the nearest are heard', () => {
    const many = Array.from({ length: 8 }, (_, i) => crossing(`${i}`, i * 200, i / 8));
    const strokes = ring(5, many, () => many.map(({ item }) => item.id));
    expect(strokes.length).toBeLessThan(3 * 13);
    expect(strokes.length).toBeGreaterThan(3 * 9);
  });
});
