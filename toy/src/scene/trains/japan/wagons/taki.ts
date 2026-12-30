import { type Point, bar, box, pipe, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Barrel, type Car, Half, M, beside, halfBarrel, handbrake, prism, sagging, underneath } from '../../kit';
import { WHITE, notes } from './lettering';

/** タキ1000, a tank wagon for petrol. */
const TAKI = { length: 86.4, half: 8.6, deck: 6.6 };
const BARREL: Barrel = { from: 9.9, to: 76.5, deep: 5.2, low: 4.3, high: 24, at: sagging(9.9, 76.5, 23.9, 9.75, 8.7) };

/** Green above and grey below, or blue from top to bottom: the colour of the barrel, what is below the line, and the frame. */
const COATS = {
  green: { upper: '#2c9a7b', lower: '#b9bbb6', frame: '#a9aba7', number: '1000-162' },
  blue: { upper: '#4d709b', lower: '#4d709b', frame: '#56739a', number: '1000-674' },
};

export function taki(which: keyof typeof COATS): Car {
  const { length: L, half: hz, deck } = TAKI;
  const { upper, lower, frame, number } = COATS[which];
  const half = new Half(L);
  halfBarrel(half, BARREL, (pen, at) => {
    const { width, low, high } = pen;
    pen.fill(0, width, low, high, upper);
    if (lower !== upper) pen.fill(0, width, low, 13.3, lower);
    pen.modelling(0.16);
    for (const u of [22, 43.2, 64.4]) pen.line([[at(u), low], [at(u), high]], 0.14, shade(lower, 0.72));
    const ink = lower === upper ? WHITE : '#4b4f4c';
    pen.text('タキ', at(44.5), 18.2, 1.05, WHITE);
    pen.text(number, at(44.5), 16.5, 1.75, WHITE);
    pen.text('ガソリン専用', at(44.5), 14.5, 1.25, WHITE);
    pen.text('燃 32 ↑', at(44.5), 12.3, 1.35, ink);
    notes(pen, ['荷重　45t', '実容積 61.6m³', '自重 17.2t'], at(12.6), 17.4, 0.85, 1.35);
    pen.text('形式 タキ1000', at(77), 17.4, 0.7, WHITE);
    // frames that cards are put into: where it goes, and when it was last looked at
    for (const u of [36.6, 44.5, 52.4]) {
      pen.fill(at(u - 1.9), at(u + 1.9), 9.4, 10.7, shade(lower, 0.6));
      pen.fill(at(u - 1.6), at(u + 1.6), 9.6, 10.5, u === 44.5 ? '#efece1' : shade(lower, 0.8));
    }
  });

  const steel = paint(frame);
  for (const s of [0, 1]) {
    const v = (u: number): number => (s ? L - u : u);
    const plate = (a: number, b: number, y0: number, y1: number, z0: number, z1: number): void => half.plate(steel, Math.min(v(a), v(b)), Math.max(v(a), v(b)), y0, y1, z0, z1);
    // the sill is there at the ends only: between them the barrel carries itself
    plate(0, 15.6, 5.2, deck, hz - 0.5, hz);
    // the plate that the barrel sits on
    plate(10.9, 15.1, deck, 11.4, 8.3, 8.75);
    plate(10.6, 15.4, 11.2, 11.7, 8.1, 9.05);
    half.plate(paint('#efece1'), Math.min(v(4), v(9.4)), Math.max(v(4), v(9.4)), 5.55, 6.25, hz, hz + 0.05);
    // steps below the corners, and rails to hold on to
    half.ladder(Math.min(v(0.9), v(3)), Math.max(v(0.9), v(3)), 2.7, 6, hz - 0.1, 2, M.bright);
    half.add(M.bright, ...pipe([[0.4, deck], [0.4, 12.9], [3.4, 12.9], [3.4, deck]].map(([u, y]): Point => [half.x(v(u)), y, hz - 0.5]), 0.3));
    half.add(M.bright, ...pipe([[5.2, deck], [5.2, 10.6], [6.8, 11.4]].map(([u, y]): Point => [half.x(v(u)), y, hz - 0.5]), 0.3));
  }
  half.wall(4.2, 9.2, 5.5, 6.3, hz + 0.08, (on) => {
    on.fill(0, 5, 5.5, 6.3, '#efece1');
    on.text(`タキ${number}`, 2.5, 5.9, 0.62, '#4b4f4c');
  });

  const kit = half.whole();
  for (const s of [-1, 1]) {
    const v = (u: number): number => s * (L / 2 - u);
    kit.add(steel, box(0.9, 2.3, 17.4, v(0.45), 5.6, 0), box(15, 1.5, 3, v(7.8), 5.7, 0), box(9.6, 0.35, 17, v(5), deck - 0.15, 0), box(4.6, 1.4, 16.4, v(12.4), 5.6, 0));
    kit.add(steel, prism([[4, deck], [8.3, deck], [8.3, 11.4], [4, 7.9], [-4, 7.9], [-8.3, 11.4], [-8.3, deck], [-4, deck]], Math.min(v(11.4), v(14.6)), Math.max(v(11.4), v(14.6))));
  }
  crownWalk(kit, shade(upper, 0.86));

  // the outlet under the lowest point with its cock, and the brake: a cylinder, a tank for its air and the rods between them
  kit.add(M.dark, rod(0.9, 2.2, 'y', 0, 3.6, 0, 14), rod(0.35, 14.5, 'z', 0, 3.3, 0, 8), rod(0.8, 1.1, 'z', 0, 3.3, 7.4, 12), rod(0.8, 1.1, 'z', 0, 3.3, -7.4, 12));
  kit.add(M.dark, rod(1.35, 6.4, 'x', 11, 3.9, 5.2, 14), rod(1.1, 4.4, 'x', -13.4, 4, -5.2, 14), box(2.6, 2.8, 2.4, -14, 4.2, 5.2), rod(0.26, 50, 'x', 0, 3.4, -3.4, 8), rod(0.26, 40, 'x', 0, 3.1, 4.2, 8));
  for (const x of [-20, -9, 9, 20]) for (const z of [-4.2, 4.2]) kit.add(M.dark, bar([x, 2.9, z], [x, 6.4, z * 1.1], 0.35));
  for (const x of [-14.8, -12]) kit.add(M.dark, box(0.5, 2.6, 1, x, 5.4, -5.2));
  underneath(kit, L, 0, 4.1);
  // the wheel of the hand brake lies flat on its post, at the end away from the ladders
  handbrake(kit, -L / 2 + 2, 13.1, 0, deck, true);
  kit.add(steel, box(1.2, 5.4, 1.5, -L / 2 + 2, 9.3, 0));
  return kit;
}

/** On top: the manhole, the valve, the walk along both sides of them with its railing, and the ladders up to it. */
function crownWalk(kit: Car, colour: string): void {
  const X = (u: number): number => u - TAKI.length / 2;
  const coat = paint(colour);
  const thin = paint(shade(colour, 0.72), 'bare');
  kit.add(coat, rod(2.1, 1.3, 'y', X(41.6), 24.3, 0, 20), rod(2.5, 0.35, 'y', X(41.6), 25, 0, 20), rod(1.3, 1.1, 'y', X(47.8), 24.2, 0, 16), rod(1.6, 0.3, 'y', X(47.8), 24.8, 0, 16), rod(0.7, 1.4, 'y', X(36.6), 24.3, 0, 12), rod(0.9, 0.3, 'y', X(36.6), 25.1, 0, 12));
  for (let i = 0; i < 6; i++) kit.add(thin, rod(0.2, 0.5, 'y', X(41.6) + 2 * Math.cos((i * Math.PI) / 3), 25.3, 2 * Math.sin((i * Math.PI) / 3), 6));
  const [from, to, foot, top] = [36.8, 65.6, 23.35, 26.4];
  const heights = Array.from({ length: 10 }, (_, i) => 3.4 + i * 2.2);
  for (const s of [-1, 1]) {
    kit.add(coat, box(to - from, 0.3, 3.6, X((from + to) / 2), foot, s * 4.7));
    for (let u = from + 1; u < to; u += 6.7) kit.add(thin, bar([X(u), foot, s * 6.4], [X(u), 21.2, s * 6.7], 0.4));
    // one pipe: up at the end, along the walk, and down beside the ladder
    const [near, far] = [62.4, 65];
    const at = ([u, y, z]: readonly number[]): Point => [X(u), y, s * z];
    kit.add(thin, ...pipe([[from, foot, 6.4], [from, top, 6.4], [near - 1, top, 6.4], [near - 0.5, top - 0.6, 7.4], [near - 0.4, 22.4, 9]].map(at), 0.26));
    kit.add(thin, ...pipe([[far + 3.6, 22.6, 4.6], [far + 3.6, top, 5.4], [far + 0.5, top - 0.3, 6.6], [far + 0.4, 22.4, 9]].map(at), 0.26));
    for (const u of [44.5, 52.8]) kit.add(thin, bar([X(u), foot, s * 6.4], [X(u), top, s * 6.4], 0.26));
    const out = (y: number): number => (y < 13 ? beside(BARREL, 64, 13, 0.5) : beside(BARREL, 64, y, 0.5));
    heights.slice(1).forEach((y, i) => {
      for (const u of [near, far]) kit.add(thin, bar([X(u), heights[i], s * out(heights[i])], [X(u), y, s * out(y)], 0.28));
    });
    for (const y of heights) kit.add(thin, bar([X(near), y, s * out(y)], [X(far), y, s * out(y)], 0.22));
  }
  kit.add(thin, bar([X(from), top, -6.4], [X(from), top, 6.4], 0.26));
}
