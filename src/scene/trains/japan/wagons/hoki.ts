import { type Point, bar, box, pipe, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, handbrake, heaped, tapered, underneath } from '../../kit';
import { WHITE, notes } from './lettering';

/** ホキ800, a hopper wagon for ballast: stones run out of it while it rolls, down chutes at both sides or between the rails. */
const HOKI = { length: 80, half: 8.8, sill: 5.2, deck: 7, rim: 19.3 };
const HOPPER = [14, 66] as const;
const BLACK = '#5a5650';

export function hoki(): Car {
  const { length: L, half: hz, sill, deck, rim } = HOKI;
  const [from, to] = HOPPER;
  const bay = (to - from) / 3;
  const steel = paint(BLACK);
  const thin = paint('#45413c', 'bare');
  const rust = paint('#a5765a');
  const half = new Half(L);
  half.plate(steel, 0, L, sill, deck, hz - 0.5, hz);
  half.wall(0.6, L - 0.6, sill + 0.1, deck - 0.1, hz + 0.03, (pen) => {
    pen.fill(0, pen.width, sill, deck, BLACK);
    pen.text('オホキ864', pen.width - 8.2, 6.1, 1.25, WHITE);
    pen.fill(31.6, 35.6, 5.35, 6.85, shade(BLACK, 0.7));
    notes(pen, ['積 5.0', '空 1.8'], 33.6, 6.45, 0.55, 0.65);
    pen.text('B1', 49, 6.1, 0.8, WHITE);
  });
  // the edge of the hopper: a board from post to post
  half.wall(from, to, rim - 3.7, rim, hz + 0.02, (pen) => {
    pen.fill(0, pen.width, pen.low, rim, BLACK);
    pen.modelling(0.14);
    notes(pen, ['荷重 30t', '自重 17.7t'], 3.4, rim - 1.2, 0.72, 1.25);
    pen.text('オホキ', bay * 1.62, rim - 1.1, 0.8, WHITE);
    pen.text('864', bay * 1.62, rim - 2.5, 1.45, WHITE);
    pen.text('形式ホキ800', to - from - 4.6, rim - 1.3, 0.7, WHITE);
  });
  half.plate(steel, from, to, rim - 3.7, rim, hz - 0.4, hz);
  half.plate(steel, from - 0.3, to + 0.3, rim - 0.5, rim + 0.1, hz - 0.5, hz + 0.45);
  for (let i = 0; i <= 3; i++) {
    const u = from + i * bay;
    half.plate(steel, u - 0.55, u + 0.55, deck, rim, hz - 0.5, hz + 0.3);
    if (i === 3) break;
    const [a, b] = [half.x(u + 0.9), half.x(u + bay - 0.9)];
    // the gate that lets the stones out, the shaft that turns it, and the chute that they slide down past the rail
    const slope = (y0: number, z0: number, y1: number, z1: number, thick: number) => {
      const plate = box(b - a, thick, Math.hypot(y1 - y0, z1 - z0));
      return plate.rotateX(Math.atan2(y1 - y0, z0 - z1)).translate((a + b) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    };
    half.add(rust, slope(7, 7.9, 10.6, 5.2, 0.35));
    half.add(rust, slope(1.7, 9.1, sill, 7.5, 0.4));
    half.add(steel, rod(0.42, b - a + 1.2, 'x', (a + b) / 2, 9.4, 7.7, 10));
    for (const x of [a + 1.4, b - 1.4]) half.add(steel, box(0.7, 2.6, 1.6, x, 9.4, 7), box(0.7, 1.8, 0.5, x, 5.8, 7.6));
  }
  half.ladder(L - 4.4, L - 1.6, 1.8, sill, hz - 0.2, 2, M.bright);
  half.ladder(1.6, 4.4, 1.8, sill, hz - 0.2, 2, M.bright);
  for (const u of [1, L - 5.4]) half.add(M.bright, ...pipe([[u, deck], [u, 12.8], [u + 0.9, 12.8]].map(([v, y]): Point => [half.x(v), y, hz - 0.6]), 0.32));

  const kit = half.whole();
  kit.add(steel, box(L, 0.5, 2 * hz - 0.6, 0, deck - 0.25, 0));
  const oblong = (x: number, z: number): [number, number][] => [[x, z], [x, -z], [-x, -z], [-x, z]];
  const reach = (to - from) / 2;
  kit.add(steel, tapered(oblong(reach - 13, 3.4), oblong(reach, hz - 0.2), 8.4, rim - 3.7));
  for (const s of [-1, 1]) kit.add(steel, box(0.4, 3.8, 2 * hz, s * (reach - 0.1), rim - 1.8, 0));
  kit.add(paint('#b4b6b0', 'stones'), heaped(-reach + 0.2, reach - 0.2, hz - 0.3, rim - 0.7, 1.7, 3));
  for (const s of [-1, 1]) {
    const v = (u: number): number => s * (L / 2 - u);
    kit.add(steel, box(0.8, 2.4, 2 * hz, v(0.4), 5.7, 0));
    // rails across the deck, a slanting ladder up to the rim, and the gear that works the gates from here
    kit.add(thin, ...pipe([[v(0.5), deck, s * -8.2], [v(0.5), 13.2, s * -8.2], [v(0.5), 13.2, s * -2.4], [v(0.5), deck, s * -2.4]], 0.34));
    kit.add(thin, bar([v(0.5), 10.4, s * -8.2], [v(0.5), 10.4, s * -2.4], 0.26));
    for (const z of [3.4, 6]) kit.add(thin, bar([v(5.4), deck, s * z], [v(13.8), rim - 0.6, s * z], 0.45));
    for (let i = 0; i < 6; i++) kit.add(thin, bar([v(6.4 + i * 1.3), deck + 1.4 + i * 1.8, s * 3.4], [v(6.4 + i * 1.3), deck + 1.4 + i * 1.8, s * 6], 0.3));
    for (const z of [-4.2, -1.6]) kit.add(M.steel, bar([v(6), deck, s * z], [v(7), 12, s * z], 0.35));
    kit.add(paint('#8b857b'), rod(1.5, 6.5, 'x', v(9.6), 9.4, s * -5.4, 16));
    kit.add(steel, box(5.5, 0.6, 3.4, v(9.6), 7.5, s * -5.4));
  }
  handbrake(kit, L / 2 - 2.6, 13.6, 5.6, deck, true);
  underneath(kit, L, sill, 5.3);
  return kit;
}
