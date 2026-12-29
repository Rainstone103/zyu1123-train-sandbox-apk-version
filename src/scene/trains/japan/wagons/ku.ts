import * as THREE from 'three';
import { bar, box, rod, shade } from '../../../drawing/build';
import { type Paint, paint } from '../../../drawing/ink';
import { type Car, Half, M, underneath } from '../../kit';
import { bareCar, coveredCar } from '../../loads/cars';
import { WHITE, notes } from './lettering';

/** ク5000, which carried cars on two decks: orange, or later in three colours with the cars under covers. */
const KU = { length: 132.7, half: 9.4, low: 4.9, sill: 6.9, deck: 15.6, edge: 17.8, rail: 22 };
/** The openings between the posts of its sides. */
const BAYS: [number, number][] = [[3.2, 27.2], [29.4, 53.3], [55.3, 78.7], [80.9, 104], [106.4, 129.5]];
const ORANGE = '#cd7352';
const [BLUE, CREAM, RED] = ['#5d93a6', '#e2dccb', '#b5493f'];

/** A plate of steel with openings in it, whose corners are round: `points` across and up, `x` from the middle. */
function pierced(width: number, low: number, high: number, holes: [u0: number, u1: number][], y0: number, y1: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape([new THREE.Vector2(0, low), new THREE.Vector2(width, low), new THREE.Vector2(width, high), new THREE.Vector2(0, high)]);
  for (const [a, b] of holes) {
    const [r, q] = [2.6, 1.4];
    const hole = new THREE.Path();
    hole.moveTo(a + q, y0).lineTo(b - q, y0).absarc(b - q, y0 + q, q, -Math.PI / 2, 0, false);
    hole.lineTo(b, y1 - r).absarc(b - r, y1 - r, r, 0, Math.PI / 2, false);
    hole.lineTo(a + r, y1).absarc(a + r, y1 - r, r, Math.PI / 2, Math.PI, false);
    hole.lineTo(a, y0 + q).absarc(a + q, y0 + q, q, Math.PI, 1.5 * Math.PI, false);
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false, curveSegments: 5 });
}

export function ku(which: 'orange' | 'tricolour'): Car {
  const { length: L, half: hz, low, sill, deck, edge, rail } = KU;
  const half = new Half(L);
  const three = which === 'tricolour';
  /** What colour it is at a distance from the left. */
  const at = (u: number): string => (three ? (u < 38 ? BLUE : u < 82 ? CREAM : RED) : ORANGE);
  const coats = new Map<string, Paint>();
  const coat = (u: number): Paint => {
    const colour = at(u);
    if (!coats.has(colour)) coats.set(colour, paint(colour));
    return coats.get(colour) as Paint;
  };
  // the side in as many parts as it has colours, joined in the middle of an opening
  const joints = three ? [0, 41.3, 80, L] : [0, L];
  joints.slice(1).forEach((to, i) => {
    const from = joints[i];
    const holes = BAYS.filter(([a, b]) => a > from && b < to).map(([a, b]): [number, number] => [a - from, b - from]);
    // an opening that lies on a joint is cut out of both of its neighbours
    const plate = (u0: number, u1: number, y0: number, y1: number): void => half.plate(coat((from + to) / 2), u0, u1, y0, y1, hz - 0.8, hz);
    const inside = BAYS.filter(([a, b]) => (a < from && b > from) || (a < to && b > to));
    let [u0, u1] = [from, to];
    for (const [a, b] of inside) {
      if (a < from) { plate(from, b, low, sill); plate(from, b, deck, edge); u0 = b; }
      else { plate(a, to, low, sill); plate(a, to, deck, edge); u1 = a; }
    }
    half.add(coat((from + to) / 2), pierced(u1 - u0, low, edge, holes.map(([a, b]): [number, number] => [a + from - u0, b + from - u0]), sill, deck).translate(half.x(u0), 0, hz - 0.8));
  });
  half.wall(48, 86, low + 0.1, sill - 0.1, hz + 0.03, (pen) => {
    pen.fill(0, pen.width, low, sill, at(60));
    if (three) pen.fill(32, pen.width, low, sill, RED);
    const ink = three ? '#4b4f4c' : WHITE;
    pen.text(three ? 'ク5556' : 'ク5102', 11, 5.9, 1.45, ink);
    notes(pen, ['荷重 12t　自重 22.3t'], 25, 5.9, 0.7, 1, ink);
  });
  half.wall(101, 131, low + 0.1, sill - 0.1, hz + 0.03, (pen) => {
    pen.fill(0, pen.width, low, sill, at(110));
    pen.text('突放禁止', 6, 5.9, 1.1, three ? '#eed28a' : WHITE);
    pen.text('形式ク5000', 21, 5.9, 0.75, WHITE);
  });
  // the railing of the upper deck
  const posts = Array.from({ length: 15 }, (_, i) => 3.4 + i * 8.99);
  posts.forEach((u, i) => {
    half.add(coat(u), box(0.4, rail - edge, 0.4, half.x(u), (rail + edge) / 2, hz - 0.3));
    if (i) for (const y of [rail - 0.15, (rail + edge) / 2]) half.add(coat(u - 4), bar([half.x(posts[i - 1]), y, hz - 0.3], [half.x(u), y, hz - 0.3], y > 20.5 ? 0.38 : 0.26));
  });
  half.ladder(0.5, 2.6, sill, edge, hz + 0.25, 7, paint(shade(at(0), 0.7), 'bare'));

  const kit = half.whole();
  const floor = paint(shade(ORANGE, 0.78));
  for (const y of [sill - 0.5, edge - 1.2]) {
    kit.add(floor, box(L - 1.6, 0.4, 2 * hz - 1.6, 0, y, 0));
    // the tracks that the wheels run in
    for (const z of [-4.8, 4.8]) kit.add(M.dark, box(L - 2, 0.3, 3.4, 0, y + 0.3, z));
  }
  for (const s of [-1, 1]) {
    // at either end a frame that one drives through, and the plates that make a way to the next wagon, standing upright
    const end = coat(s > 0 ? L : 0);
    kit.add(end, pierced(2 * hz, low, edge, [[1.6, 2 * hz - 1.6]], sill, deck).rotateY(Math.PI / 2).translate(s * (L / 2 - 0.4) - 0.4, 0, hz));
    for (const z of [-4.8, 4.8]) for (const y of [sill, edge - 0.4]) kit.add(end, box(0.4, 3.6, 3.8, s * (L / 2 - 0.16), y + 1.8, z));
    kit.add(M.dark, box(26, 2.6, 5.4, s * 24, 3.7, s * 5.2), rod(1.15, 0.3, 'z', s * 15, 3.6, s * 8.4, 16));
  }
  const colours = ['#e3dccb', '#a8483f', '#4f7393', '#c9a24e', '#6f8a6a', '#b9bbb6', '#d9d1bd', '#7a4a4a'];
  [19.1, 51.6, 83.4, 114.8].forEach((u, i) => {
    for (const up of [0, 1]) {
      const [x, y] = [half.x(up ? u : u + 0.8), up ? edge - 0.8 : sill];
      if (three) coveredCar(kit, x, y);
      else bareCar(kit, x, y, colours[(i * 3 + up * 5) % 8], (i + up) % 3 ? 'saloon' : 'hatch');
    }
  });
  underneath(kit, L, low, 4);
  return kit;
}
