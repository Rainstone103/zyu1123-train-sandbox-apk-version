import { describe, expect, it } from 'vitest';
import { DEG, pose } from './math';
import { curvatureAt, isStraight, layPath, nearestOnPath, pathPoseAt, tightest } from './path';

describe('a path laid from several parts', () => {
  // straight on, a quarter of a turn to the left, back again to the right, and straight on
  const path = layPath(0, 1, [100, [50, 90], [80, -90], 40], pose(10, 20, 0));

  it('runs on from each of them into the next', () => {
    expect(path.len).toBeCloseTo(100 + 50 * 90 * DEG + 80 * 90 * DEG + 40, 9);
    const end = pathPoseAt(path, path.len);
    expect(end.x).toBeCloseTo(10 + 100 + 50 + 80 + 40, 9);
    expect(end.y).toBeCloseTo(20 + 50 + 80, 9);
    expect(end.h).toBeCloseTo(0, 9);
  });

  it('knows how it bends where', () => {
    expect([50, 120, 200, path.len].map((s) => +curvatureAt(path, s).toFixed(4))).toEqual([0, 0.02, -0.0125, 0]);
    expect(isStraight(path)).toBe(false);
    expect(isStraight(layPath(0, 1, [30, 40]))).toBe(true);
    expect(tightest(path)).toBeCloseTo(50, 9);
    expect(tightest(layPath(0, 1, [30]))).toBe(Infinity);
  });

  it('finds the nearest spot on whichever part that is, and within the part that is asked for', () => {
    for (let s = 0; s <= path.len; s += 7) {
      const on = pathPoseAt(path, s);
      const hit = nearestOnPath(path, on.x - 3 * Math.sin(on.h), on.y + 3 * Math.cos(on.h));
      expect(hit.s).toBeCloseTo(s, 6);
      expect(hit.dist).toBeCloseTo(3, 6);
    }
    expect(nearestOnPath(path, 0, 20, 30, 60)).toEqual({ s: 30, dist: 40 });
    expect(nearestOnPath(path, 1000, 170, 30, path.len - 10).s).toBeCloseTo(path.len - 10, 9);
    // an end that rounding has moved off the path by a hair is still an end
    expect(nearestOnPath(path, 1000, 150, path.len + 1e-9, path.len + 1e-9).dist).toBeCloseTo(720, 3);
  });
});
