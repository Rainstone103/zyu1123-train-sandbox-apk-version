/** A sum that ought to come to nothing: so much of each of these unknowns, and what there is besides. */
export interface Row {
  of: readonly (readonly [unknown: number, times: number])[];
  off: number;
}

/**
 * The unknowns for which the squares of all these sums are the least together.
 * Each of them is taken out in turn, those first that have to do with the
 * fewest others: so a long line in which everything hangs only on its
 * neighbours takes no more work for each of them than a short one.
 */
export function leastSquares(rows: readonly Row[], count: number): number[] {
  const matrix = Array.from({ length: count }, () => new Map<number, number>());
  const found = new Array<number>(count).fill(0);
  const add = (i: number, j: number, much: number): unknown => matrix[i].set(j, (matrix[i].get(j) ?? 0) + much);
  for (const { of, off } of rows) {
    for (const [i, times] of of) {
      found[i] -= times * off;
      for (const [j, others] of of) add(i, j, times * others);
    }
  }

  const left = new Set(matrix.keys());
  const order: number[] = [];
  while (left.size) {
    let next = -1;
    for (const i of left) if (next < 0 || matrix[i].size < matrix[next].size) next = i;
    left.delete(next);
    order.push(next);
    const row = matrix[next];
    const own = row.get(next)!;
    row.delete(next);
    found[next] /= own;
    for (const [j, much] of row) {
      matrix[j].delete(next);
      found[j] -= much * found[next];
      for (const [k, more] of row) add(j, k, (-much * more) / own);
    }
    for (const [j, much] of row) row.set(j, much / own);
  }
  for (const i of order.reverse()) for (const [j, much] of matrix[i]) found[i] -= much * found[j];
  return found;
}
