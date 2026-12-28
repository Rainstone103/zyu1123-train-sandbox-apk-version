import { type Assembly, bar, rod } from '../../drawing/build';
import { paint } from '../../drawing/ink';

const BARK = [paint('#9a7a5b'), paint('#8c6f54'), paint('#a8886a')];
const CUT = paint('#e0c79c', 'bare');

/** A number that is the same every time, between 0 and 1. */
const chance = (n: number): number => {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** A pile of logs, so long and so wide and `rows` high, that lies between stakes and is tied down with ropes. */
export function logs(kit: Assembly, x: number, y: number, length: number, wide: number, rows: number): void {
  const pitch = 3.1;
  const across = Math.floor(wide / pitch);
  let high = y;
  for (let row = 0; row < rows; row++) {
    const count = across - (row % 2);
    for (let i = 0; i < count; i++) {
      const n = row * 17 + i * 5 + Math.round(x);
      const r = 1.35 + chance(n) * 0.35;
      const long = length - chance(n + 3) * 3;
      const [at, z] = [x + (chance(n + 7) - 0.5) * 1.6, (i - (count - 1) / 2) * pitch];
      kit.add(BARK[Math.floor(chance(n + 11) * 3)], rod(r, long, 'x', at, high + 1.5, z, 9, r * 0.92));
      for (const s of [-1, 1]) kit.add(CUT, rod(r * 0.8, 0.08, 'x', at + s * (long / 2 + 0.03), high + 1.5, z, 9));
    }
    high += row % 2 ? 2.7 : 2.75;
  }
  const rope = paint('#5b554d', 'bare');
  for (const d of [-length * 0.24, length * 0.24]) {
    for (const s of [-1, 1]) kit.add(rope, bar([x + d, y, s * (wide / 2 + 0.5)], [x + d, high - 1.6, s * (wide / 2 - 0.2)], 0.22), bar([x + d, high - 1.6, s * (wide / 2 - 0.2)], [x + d, high + 0.35, 0], 0.22));
  }
}
