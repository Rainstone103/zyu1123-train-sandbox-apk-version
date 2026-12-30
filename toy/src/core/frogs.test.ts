import { describe, expect, it } from 'vitest';
import { frogsOf } from './frogs';
import { DEG } from './math';
import { PIECES, getDef } from './pieces';

const found = (id: string) => frogsOf(getDef(id)).map((path) => path.map(({ s, side, other }) => [Math.round(s), side, other]));

describe('where rails cross rails', () => {
  it('a turnout has one frog, on the side of either way that the other one leaves to', () => {
    expect(found('PL541-15')).toEqual([[[99, 1, 1]], [[98, -1, 0]]]);
    expect(found('PR541-15')).toEqual([[[99, -1, 1]], [[98, 1, 0]]]);
    // the sharper the points, the nearer to the toe
    expect(found('PL140-30')[0][0][0]).toBeLessThan(found('PL280-30')[0][0][0]);
  });

  it('a crossing has four on each of its tracks', () => {
    for (const [id, angle] of [['X37-90', 90], ['X72.5-30', 30], ['XL140-15', 15], ['X37-90-WT', 90]] as const) {
      for (const path of frogsOf(getDef(id))) {
        expect(path, id).toHaveLength(4);
        for (const { angle: at } of path) expect(at / DEG, id).toBeCloseTo(angle, 6);
      }
    }
  });

  it('every way over a double crossover meets three others, and mirrors the one beside it', () => {
    const [left, right, ...across] = found('PX280');
    expect(left.map(([s]) => s)).toEqual(right.map(([s]) => s));
    expect(left.map(([, side]) => side)).toEqual(right.map(([, side]) => -side));
    for (const way of across) expect(way).toHaveLength(6);
  });

  it('there are none where only one track runs, or two side by side', () => {
    for (const def of PIECES.filter(({ kind }) => ['straight', 'curve', 'double', 'stop'].includes(kind))) expect(frogsOf(def).flat(), def.id).toEqual([]);
    for (const def of PIECES.filter(({ kind }) => kind === 'turnout')) for (const path of frogsOf(def)) expect(path.length, def.id).toBeGreaterThan(0);
  });
});
