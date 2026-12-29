import { type Point, bar, box, pipe, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, SASH, arched, gableAt, prism, tank, underneath } from '../../kit';
import { WHITE, notes } from './lettering';
import { sprung } from './twoAxle';

/** ヨ8000, the last guard's vans: a small cabin with a deck at either end, and red lamps at the end of the train. */
const YO = { length: 43.1, half: 8.55, sill: 6.8, eaves: 23.7, rise: 2.4 };
const CABIN = [11.4, 32.9] as const;
const ROOF = [5.4, 37.3] as const;
const BLACK = '#58544e';

export function yo(): Car {
  const { length: L, half: hz, sill, eaves, rise } = YO;
  const [u0, u1] = CABIN;
  const steel = paint(BLACK);
  const thin = paint('#45413c', 'bare');
  const white = paint('#e7dfcb');
  const half = new Half(L);
  half.wall(u0, u1, sill, eaves, hz - 0.2, (pen) => {
    const at = (u: number): number => u - u0;
    pen.fill(0, pen.width, sill, eaves, BLACK);
    pen.modelling(0.16);
    pen.pane(at(14), at(17.9), 17.4, 19.1, 0.8, SASH, 0.28);
    pen.pane(at(23.9), at(28.7), 13.6, 19.3, 0.45, SASH, 0.32);
    pen.text('ヨ', at(22.2), 11.3, 0.8, WHITE);
    pen.text('8632', at(22.2), 9.9, 1.6, WHITE);
    pen.text('換算　1.0', at(22.5), 8.3, 0.65, WHITE);
    pen.text('形式ヨ8000', at(29.4), 11.4, 0.65, WHITE);
    notes(pen, ['札　セイ', '自重 10.4t'], at(13.4), 9.8, 0.62, 1.4);
    pen.fill(at(14.2), at(18), 9.2, 9.5, WHITE);
    pen.fill(at(19.3), at(20.9), 8, 9.2, '#e7dfcb');
    pen.seam(at(30.6), at(31.8), 8, 9.2, WHITE, 0.12);
  });
  half.plate(steel, 32.1, 32.5, sill, eaves - 0.6, hz - 0.2, hz + 0.15); // the pipe that brings the rain down
  half.plate(steel, 0, L, 5.4, sill, hz - 0.9, hz);
  // the box for the batteries, and what the van stands on
  half.plate(paint(shade(BLACK, 1.2)), 17, 21.7, 1.2, 5.1, 6.4, 7.8);
  for (const u of [8.55, L - 8.55]) sprung(half, u, 6);
  // the canopies, deeper at their very ends
  for (const [a, b, end] of [[ROOF[0], u0, ROOF[0]], [u1, ROOF[1], ROOF[1]]]) {
    half.plate(steel, a, b, 21.6, eaves, hz - 0.5, hz);
    half.plate(steel, Math.min(end, end + (end < 20 ? 1.4 : -1.4)), Math.max(end, end + (end < 20 ? 1.4 : -1.4)), 20.6, 21.7, hz - 0.5, hz);
  }
  // panels round the decks with a rail on top of each: a gap is left for the steps, whose ladder is white at one end
  const rail = (points: [u: number, y: number][], coat = thin): void => void half.add(coat, ...pipe(points.map(([u, y]): Point => [half.x(u), y, hz - 0.3]), 0.34));
  half.plate(steel, 4.6, u0, sill, 11.7, hz - 0.5, hz - 0.2);
  rail([[4.6, sill], [4.6, 14.6], [5, 14.9], [u0 - 0.9, 14.9], [u0 - 0.5, 14.5], [u0 - 0.5, 11.7]]);
  rail([[0.4, sill], [0.4, 14.9], [2.4, 14.9], [2.8, 14.5], [2.8, sill]]);
  half.plate(steel, u1, 37.4, sill, 11.7, hz - 0.5, hz - 0.2);
  rail([[u1 + 0.5, 11.7], [u1 + 0.5, 14.5], [u1 + 0.9, 14.9], [36.4, 14.9], [36.8, 14.5], [36.8, 11.7]]);
  rail([[37.7, sill], [37.7, 15.4]], M.bright);
  rail([[42.8, sill], [42.8, 14.9], [40.4, 14.9], [40, 14.5], [40, sill]]);
  half.ladder(0.6, 5.6, 2, 6, hz - 0.2, 2, thin);
  half.ladder(38, 42.6, 1.9, 6, hz - 0.2, 2, M.bright);
  half.add(white, box(4.4, 0.25, 1.5, half.x(40.3), 2.35, hz - 0.8));

  const kit = half.whole();
  kit.add(steel, box(L, 0.6, 2 * hz - 0.6, 0, sill - 0.3, 0));
  const top = arched(hz, eaves, rise);
  const inner: [number, number][] = [...top, [-hz, eaves - 0.6], [hz, eaves - 0.6]];
  // both ends of the roof hang over by a different length, but each of them by its own on either side of the wagon
  kit.add(paint('#6a655e'), prism([...inner].reverse().map(([z, y]) => [-z, y] as const), half.x(ROOF[0]), half.x(ROOF[1])));
  for (const s of [-1, 1]) {
    const reach = s > 0 ? half.x(ROOF[1]) : half.x(ROOF[0]);
    // the board that closes the canopy
    kit.add(steel, prism([[hz, 20.6], ...top, [-hz, 20.6]], Math.min(reach, reach - s * 0.5), Math.max(reach, reach - s * 0.5)));
    // the wall of the cabin: a door between two windows
    const wall = s > 0 ? half.x(u1) : half.x(u0);
    kit.add(steel, gableAt([[-hz + 0.2, sill], [hz - 0.2, sill], [hz - 0.2, eaves], [-hz + 0.2, eaves]], wall, s));
    kit.sign(15, 15, (pen) => {
      pen.fill(-7.5, 7.5, 0, 15, BLACK);
      pen.seam(-2.6, 2.6, 0.4, 14, shade(BLACK, 0.55), 0.25);
      pen.pane(-1.5, 1.5, 7, 12.4, 0.5, SASH, 0.3);
      for (const a of [-6.6, 3.6]) pen.pane(a, a + 3, 7, 12.4, 0.5, SASH, 0.3);
      pen.fill(1.9, 2.2, 5.6, 6.6, WHITE);
    }, (board) => (s < 0 ? board.rotateY(Math.PI) : board).translate(wall + s * 0.05, sill + 7.6, 0));
    // the end of the deck: a panel to either side with a rail over it, and a red lamp on each
    const end = s * (L / 2 - 0.3);
    for (const t of [-1, 1]) {
      kit.add(steel, box(0.35, 4.9, 4.8, end, sill + 2.45, t * 5.6));
      kit.add(thin, ...pipe([[end, 11.7, t * 3.3], [end, 14.9, t * 3.5], [end, 14.9, t * 7.8], [end, sill, t * 8.2]], 0.34));
    }
    kit.add(steel, box(0.8, 2, 2 * hz, end, 5.8, 0), bar([end, 12.8, -3.3], [end, 12.8, 3.3], 0.2));
  }
  for (const z of [-5.8, 5.8]) {
    kit.add(paint('#3f3b37'), rod(1.05, 0.5, 'x', L / 2 + 0.05, 9.6, z, 20));
    kit.lamp('tail', 0.8, L / 2 + 0.3, 9.6, z);
  }
  // ventilators, and the chimney of the stove
  for (const u of [15.4, 27]) {
    kit.add(paint('#6a655e'), box(3.4, 0.9, 3, half.x(u), eaves + rise + 0.3, 0), box(4.8, 0.7, 4.2, half.x(u), eaves + rise + 1, 0));
  }
  kit.add(M.dark, rod(0.55, 1.7, 'y', half.x(21.4), eaves + rise + 0.6, 2.6, 10), tank(6, 5.4, -3.6, 1.2, 3.8, sill - 0.5));
  underneath(kit, L, 0, 4.9);
  return kit;
}
