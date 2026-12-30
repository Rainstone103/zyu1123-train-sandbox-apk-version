import type { Livery } from '../../../data/trains';
import { box } from '../../drawing/build';
import { paint } from '../../drawing/ink';
import { GLASS, MIDDLE, belly, door, prow, row, st, walled } from '../bullet';
import { type Car, M, type SidePen, type Station, aerial, buildStreamliner, diamond, oval, slab, slabUp, tapered } from '../kit';

/** The first Shinkansen trains, with a round nose like an aeroplane's: the 0 series, and the 200 series made for snow. */

const FULL = st(50, 24.7, 4.8, 10.56, 10, 3, 0.6);
const NOSE: Station[] = [
  st(0, 11.4, 9.2, 1.1, 10.3, 2, 0.4),
  st(0.7, 13.1, 7.7, 3.4, 10.2, 2, 1.1),
  st(2.4, 14.8, 6.4, 5.7, 10.1, 2.05, 1.7),
  st(6, 16.4, 5.5, 7.8, 10, 2.15, 1.6),
  st(12, 17.8, 4.9, 9.4, 10, 2.3, 1.1),
  st(19, 18.6, 4.8, 10.2, 10, 2.4),
  st(23, 19.3, 4.8, 10.4, 10, 2.3),
  st(28, 21.9, 4.8, 10.5, 10, 2),
  st(33, 23.8, 4.8, 10.56, 10, 2.1),
  st(40, 24.5, 4.8, 10.56, 10, 2.5),
  FULL,
];
const CAB = 157.2;

function side(pen: SidePen, livery: Livery, cab: boolean, snow: boolean): void {
  const L = pen.width;
  const colour = livery.body;
  const seam = '#8d938f';
  const at = (d: number): number => L - d;
  pen.fill(0, L, pen.low, pen.high, snow ? '#f0ebda' : '#ece7d8');
  pen.fill(0, cab ? at(20) : L, pen.low, 6.1, colour);
  if (cab) pen.poly([[at(20), pen.low], [at(12), pen.low], [at(20), 6.1]], colour);
  // the band round the windows starts in a curve ahead of the doors
  pen.fill(0, cab ? at(42.5) : L, 10.4, 16.7, colour);
  if (cab && snow) pen.poly([[at(42.6), 16.7], [at(40.4), 16.3], [at(38.4), 15], [at(37.2), 13.1], [at(36.9), 11.6], [at(37.4), 10.4], [at(42.6), 10.4]], colour);
  else if (cab) pen.round(at(47.5), at(39.5), 10.4, 16.7, 3.1, colour);
  if (snow) pen.fill(0, cab ? at(48) : L, 21.2, pen.high, '#b9b8ae');
  pen.fill(0, cab ? at(snow ? 46 : 50) : L, 20.6, 21.2, colour);
  // louvres of the air conditioning along both shoulders of the roof
  if (!snow) for (let x = 6; x < (cab ? at(56) : L - 8); x += 9.6) pen.louvre(x, x + 6.2, 22.2, 23.5, 4, '#7d817c', '#c8c6ba');

  const entry = (x0: number, x1: number): void => door(pen, x0, x1, 7.4, 19.6, [12, 16.2], seam, 2.6);
  if (cab) {
    pen.poly([[at(22.4), 19], [at(22.4), 21.6], [at(29), 24.4], [at(31.4), 25], [at(31.4), 20.2], [at(28), 19.2]], '#2d3338');
    pen.poly([[at(23.8), 19.5], [at(30.4), 22.8], [at(30.4), 20.6], [at(27.4), 19.6]], '#66757b');
    pen.poly([[at(31.9), 20.3], [at(31.9), 23.4], [at(34.4), 23.4], [at(34.8), 20.6]], '#3c4449');
    pen.poly([[at(35.3), 20.6], [at(35), 23.2], [at(36.8), 22.6], [at(37.8), 20.8]], '#3c4449');
    pen.seam(at(45.4), at(41.4), 7.4, 19.6, seam, 0.18);
    pen.pane(at(44.4), at(42.4), 12.4, 16.2, 0.4);
    entry(at(52), at(47.4));
    if (snow) row(pen, at(58 + 14 * 6.12 + 3.2), 15, 6.12, 3.2, 11.8, 15.4, 0.8);
    else for (let i = 0; i < 8; i++) pen.pane(at(58 + i * 11.75 + 9), at(58 + i * 11.75), 11.7, 15.7, 0.9, '#c9ccc8', 0.25);
    pen.text(`${snow ? 221 : 21}-${livery.number}`, at(120), 8.6, 0.9, colour);
  } else {
    entry(1.6, 6.4);
    entry(L - 6.4, L - 1.6);
    if (snow) row(pen, 16.8, 20, 6.12, 3.2, 11.8, 15.4, 0.8);
    else for (let i = 0; i < 10; i++) pen.pane(16.4 + i * 12.5, 26 + i * 12.5, 11.7, 15.7, 0.9, '#c9ccc8', 0.25);
    pen.text(`${snow ? 226 : 26}-${livery.number}`, L / 2, 8.6, 0.9, colour);
  }
}

function build(kind: string, livery: Livery, snow: boolean): Car {
  const cab = kind === 'cab';
  const L = cab ? CAB : MIDDLE;
  return buildStreamliner({
    length: L,
    stations: cab ? NOSE : [{ ...FULL, d: 0 }],
    side: (pen) => side(pen, livery, cab, snow),
    fit: (kit, hull) => {
      belly(kit, { colour: livery.body, length: L, half: 10.56, front: cab ? 24.4 : undefined });
      if (snow) for (let x = -60; x < (cab ? 26 : 62); x += 20) kit.add(paint('#a9a89f'), box(15, 0.9, 12, x, 24.7, 0));
      if (kind === 'motor') {
        if (snow) walled(kit, '#dedac9', -44, 24.7, [[-12, 23.4], [-10, 27], [10, 27], [12, 23.4]], 6.2, 6);
        else diamond(kit, -44, 24.4, 6.2);
        aerial(kit, 20, 24.6);
      }
      if (!cab) return;
      const x = L / 2;
      const plough = paint(livery.body);
      if (snow) {
        // a deep plough whose lip throws the snow forwards and to the sides
        kit.add(plough, tapered(prow(x + 1.8, 9, 10.4, 14), prow(x - 1.6, 8.4, 9.9, 14), 3.2, 6.1));
        kit.add(plough, tapered(prow(x - 0.6, 8, 8.9, 14), prow(x + 0.4, 8.4, 9.5, 14), 1.1, 3.2));
        kit.add(paint('#dedac9'), slabUp([[x - 39.4, 24.2], [x - 40, 27.4], [x - 38.6, 27.4], [x - 36.4, 24.2]], 0.3)); // aerial
      } else {
        // with a lip that juts out under the nose
        kit.add(plough, tapered(prow(x + 0.2, 8, 9.5, 13), prow(x - 2, 8.2, 9.9, 13), 1.2, 5.3), slab(prow(x - 0.3, 8.8, 9.9, 13), 5.2, 6.1));
        kit.add(M.light, box(4, 0.5, 0.9, x - 38, 25.4, 0), ...[-1.4, 1.4].map((d) => box(0.5, 1, 0.6, x - 38 + d, 24.8, 0)));
      }
      // the round cover over the coupler
      const ring = oval(0, 11, 5.1, snow ? 4.9 : 5.6, 72);
      if (snow) kit.add(paint('#e6dfc6'), hull.onFront(oval(0, 11, 5.1, 4.9, 40)));
      kit.add(paint('#8d938f', 'bare'), hull.seam([...ring, ring[0]]));
      for (const s of [-1, 1] as const) {
        // one big round glass on each flank, with the white and the red lamp behind it
        kit.add(M.bright, hull.onSide(oval(11.6, 10, 2), s));
        const lift = (shape: ReturnType<typeof hull.onSide>, by: number) => shape.translate(by, 0, s * by);
        kit.add(GLASS, lift(hull.onSide(oval(11.6, 10, 1.72), s), 0.04));
        kit.lens('head', lift(hull.onSide(oval(10.85, 10, 0.72), s), 0.08));
        kit.lens('tail', lift(hull.onSide(oval(12.35, 10, 0.72), s), 0.08), true);
      }
    },
  });
}

export const s0 = (kind: string, livery: Livery): Car => build(kind, livery, false);
export const s200 = (kind: string, livery: Livery): Car => build(kind, livery, true);
