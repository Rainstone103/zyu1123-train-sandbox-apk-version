/** A part of a sheet, counted in pixels from the upper left corner. */
export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A sheet that things are put on one after the other, each of them as high up as there is any room for it. */
export class Room {
  /** How far down it is taken, from left to right: each entry holds from its `x` to the next one's. */
  private taken: { x: number; y: number }[] = [{ x: 0, y: 0 }];

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {}

  /** A place for something of this size, or null if there is none left. */
  take(width: number, height: number): Place | null {
    const { taken } = this;
    let [x, y] = [0, Infinity];
    for (const start of taken) {
      if (start.x + width > this.width) break;
      const top = Math.max(...taken.filter((t, i) => t.x < start.x + width && (taken[i + 1]?.x ?? this.width) > start.x).map((t) => t.y));
      if (top < y) [x, y] = [start.x, top];
    }
    const end = x + width;
    if (y + height > this.height) return null;
    const after = taken.filter((t) => t.x <= end).pop()!; // what the end of it stands on
    this.taken = [...taken.filter((t) => t.x < x), { x, y: y + height }, ...(end < this.width ? [{ x: end, y: after.y }] : []), ...taken.filter((t) => t.x > end)];
    return { x, y, width, height };
  }
}
