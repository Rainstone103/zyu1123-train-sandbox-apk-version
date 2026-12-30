import { describe, expect, it } from 'vitest';
import { type Row, leastSquares } from './squares';

describe('least squares', () => {
  it('solves what can be solved', () => {
    // x + 2y = 5, 3x - y = 1
    const found = leastSquares([{ of: [[0, 1], [1, 2]], off: -5 }, { of: [[0, 3], [1, -1]], off: -1 }], 2);
    expect(found[0]).toBeCloseTo(1, 9);
    expect(found[1]).toBeCloseTo(2, 9);
  });

  it('shares out what cannot', () => {
    // twenty steps in a row that ought to be nothing, from 0 to 10
    const steps = 20;
    const rows: Row[] = Array.from({ length: steps }, (_, i) => ({ of: [...(i ? [[i - 1, -1] as const] : []), ...(i < steps - 1 ? [[i, 1] as const] : [])], off: i < steps - 1 ? 0 : 10 }));
    leastSquares(rows, steps - 1).forEach((at, i) => expect(at).toBeCloseTo((10 * (i + 1)) / steps, 9));
  });

  it('takes a thousand unknowns in a row as easily as ten', () => {
    const count = 1000;
    const rows: Row[] = [{ of: [[0, 1]], off: -1 }, ...Array.from({ length: count - 1 }, (_, i): Row => ({ of: [[i, -1], [i + 1, 1]], off: -1 }))];
    expect(leastSquares(rows, count).at(-1)).toBeCloseTo(count, 6);
  });
});
