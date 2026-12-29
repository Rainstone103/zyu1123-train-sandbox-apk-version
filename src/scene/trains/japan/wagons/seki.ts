import { box, pipe, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, handbrake, heaped, mirroredAt, underneath } from '../../kit';
import { WHITE, notes } from './lettering';

/** セキ8000, a hopper wagon for coal that ran in Hokkaido only. The coal falls out at the sides, between the bogies. */
const SEKI = { length: 53.7, half: 8.6, low: 5, flange: 10.6, rim: 21 };
const BLACK = '#5b5751';

export function seki(): Car {
  const { length: L, half: hz, low, flange, rim } = SEKI;
  const half = new Half(L);
  const steel = paint(BLACK);
  const edge = paint(shade(BLACK, 0.82));
  half.wall(0, L, low, rim, hz, (pen) => {
    pen.fill(0, L, low, rim, BLACK);
    pen.modelling(0.2);
    pen.fill(0.8, 3, rim - 2, rim - 1, '#e7dfcb');
    pen.fill(L - 3, L - 0.8, rim - 2, rim - 1, '#e7dfcb');
    for (const u of [1.9, L - 1.9]) pen.text('道外禁止', u, rim - 1.5, 0.55, '#b4502f', 2);
    notes(pen, ['荷重 30t', '自重 15.6t'], 5, 14.4, 0.72, 1.4);
    pen.text('セキ', 26.8, 15.3, 0.95, WHITE);
    pen.text('8029', 26.8, 13.9, 1.7, WHITE);
    pen.text('形式セキ8000', 49.1, 14.6, 0.62, WHITE);
    notes(pen, ['積 4.5', '空 1.6'], 28.3, 7.9, 0.62, 0.8);
    pen.fill(24.2, 26.1, 6.7, 8.2, '#e7dfcb');
    pen.seam(49.4, 50.9, 6.3, 8, WHITE, 0.12);
    pen.text('A1', 48.2, 7.1, 0.75, WHITE);
  });
  // uprights above the flange that both halves of the hopper are bolted together at, and more of them below it
  for (const u of [6.65, 20.1, 33.7, 47]) half.plate(steel, u - 0.25, u + 0.25, flange, rim, hz, hz + 0.45);
  for (const u of [6.65, 12.5, 18.4, 24, 29.9, 35.5, 41.4, 47.1]) half.plate(steel, u - 0.2, u + 0.2, low, flange, hz, hz + 0.4);
  half.plate(steel, 0, 0.4, low, rim, hz, hz + 0.3);
  half.plate(steel, L - 0.4, L, low, rim, hz, hz + 0.3);
  half.plate(edge, 0, L, flange - 0.25, flange + 0.25, hz, hz + 0.75);
  half.plate(edge, 0, L, low - 0.1, low + 0.3, hz, hz + 0.6);
  half.plate(edge, 0, L, rim - 0.45, rim, hz, hz + 0.55);
  // rungs at the corners
  for (const u of mirroredAt(L, [1.8])) {
    for (const y of [7, 9.2, 12.9, 16]) half.add(M.steel, ...pipe([[half.x(u - 1), y, hz], [half.x(u - 1), y, hz + 0.6], [half.x(u + 1), y, hz + 0.6], [half.x(u + 1), y, hz]], 0.2));
  }

  const kit = half.whole();
  for (const s of [-1, 1]) {
    // the end stands back between the sides, with a step across it at half its height
    const x = s * (L / 2 - 1.6);
    kit.add(steel, box(0.5, rim - low, 2 * hz, x, (low + rim) / 2, 0), box(1.6, 0.5, 2 * hz, x + s * 0.8, rim - 0.25, 0), box(1.8, 0.35, 2 * hz - 0.6, x + s * 0.7, flange, 0));
    for (const z of [-5, 0, 5]) kit.add(steel, box(0.8, rim - low - 1, 0.5, x + s * 0.4, (low + rim) / 2, z));
    kit.add(edge, box(1.6, 2.1, 17.4, s * (L / 2 - 0.8), low + 0.8, 0));
    for (const y of [13, 15.5, 18]) kit.add(M.steel, ...pipe([[x, y, s * 5.6], [x + s, y, s * 5.6], [x + s, y, s * 7.8], [x, y, s * 7.8]], 0.24));
  }
  kit.add(paint('#4f4b46'), heaped(-L / 2 + 1.9, L / 2 - 1.9, hz - 0.1, rim - 1, 2.6, 3));
  underneath(kit, L, 5.2, 6.3);
  handbrake(kit, -L / 2 - 0.4, 18.6, -4.2, flange);
  return kit;
}
