import * as THREE from 'three';
import { type Assembly, type Face, bar, box, letter, rod, sheet } from '../../drawing/build';
import { paint } from '../../drawing/ink';
import { along, curve } from '../bullet';
import { M, type SidePen, type Station, halfSection, loft, prism, slabUp, stationAt } from '../kit';

/** What the fast trains of China have in common, at 1:160. `d` is a distance back from the tip of the nose, or from the front end. */

type Line = ReadonlyArray<readonly [number, number]>;

/** Insulators on their roofs are of red silicone. */
export const SILICONE = paint('#a8433a');

// ---------------------------------------------------------------------------
// Bodies

/** The lower edge of a body raised to `bottom`; its flank above that stays what it was. */
const cutAt = (s: Station, bottom: number): Station => ({ ...s, bottom, tuck: s.tuck * ((s.belt - bottom) / (s.belt - s.bottom)) ** 2 });

/** The same body with its lower edge raised to `line` wherever that is higher: room for the bogies between the skirts. */
export function welled(stations: Station[], line: Line): Station[] {
  const corners = line.filter(([d]) => !stations.some((s) => Math.abs(s.d - d) < 0.03)).map(([d]) => stationAt(stations, d));
  return [...stations, ...corners].sort((a, b) => a.d - b.d).map((s) => cutAt(s, Math.max(s.bottom, along(line, s.d))));
}

/** The height of a body's upper side at `d`, so far from its middle. */
export function crest(stations: Station[], d: number, a: number): number {
  const s = stationAt(stations, d);
  return s.belt + (s.top - s.belt) * (1 - (Math.abs(a) / s.half) ** s.e) ** (1 / s.e);
}

/** Half a section from one height to another, as points (z, y) from the lower one up. */
export function slice(section: Station, y0: number, y1: number): [number, number][] {
  const line = halfSection(section);
  const at = (y: number): [number, number] => {
    const i = Math.max(line.findIndex((p) => p[1] > y - 1e-6), 1);
    const [[z0, h0], [z1, h1]] = [line[i - 1], line[i]];
    return [h1 > h0 ? z0 + ((z1 - z0) * (y - h0)) / (h1 - h0) : z1, y];
  };
  return [at(y0), ...line.filter(([, y]) => y > y0 + 1e-6 && y < y1 - 1e-6), at(y1)];
}

/** Such an outline on the other side, from its last point back to its first. */
export const mirror = (outline: [number, number][]): [number, number][] => outline.map(([z, y]): [number, number] => [-z, y]).reverse();

/** A section from one height to another, all round: the outline of a prism. */
export function ring(section: Station, y0: number, y1: number): [number, number][] {
  const right = slice(section, y0, y1);
  return [...right, ...mirror(right.filter(([z]) => z > 1e-6))];
}

/** A line with a breadth, as an outline seen from above. */
export function ribbon(line: Line, wide: number): [number, number][] {
  const side = (s: number): [number, number][] =>
    line.map(([d, a], i) => {
      const [p, q] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [d - (s * wide * (q[1] - p[1])) / long / 2, a + (s * wide * (q[0] - p[0])) / long / 2];
    });
  return [...side(1), ...side(-1).reverse()];
}

/** A seam laid closer to the body: the pen draws round whatever stands off, and the strokes of small letters would run together. */
export function settled(seam: THREE.BufferGeometry, by = 0.09): THREE.BufferGeometry {
  const [p, n] = [seam.getAttribute('position'), seam.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * by, p.getY(i) - n.getY(i) * by, p.getZ(i) - n.getZ(i) * by);
  return seam;
}

/** The same with a wall under it down to the body. Where one looks along the surface that makes it an edge, not a thread beside the outline. */
export function rooted(seam: THREE.BufferGeometry, by?: number): THREE.BufferGeometry[] {
  const [p, n] = [settled(seam, by).getAttribute('position'), seam.getAttribute('normal')];
  const [position, normal, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < p.count; i += 2) {
    const up = new THREE.Vector3().fromBufferAttribute(n, i);
    const top = new THREE.Vector3().fromBufferAttribute(p, i).lerp(new THREE.Vector3().fromBufferAttribute(p, i + 1), 0.5);
    position.push(...top, ...top.clone().addScaledVector(up, -0.2));
    normal.push(...up, ...up);
    if (i) index.push(i - 2, i - 1, i + 1, i - 2, i + 1, i, i - 2, i + 1, i - 1, i - 2, i, i + 1);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  wall.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  wall.setIndex(index);
  return [seam, wall];
}

/** The covers of the gangway at an end of a car: ribs of pale rubber down to `foot`, and the dark gear between the cars below that. */
export function bellows(kit: Assembly, section: Station, end: number, foot: number, colour: string, dark = '#45413d'): void {
  const ring = (inset: number, from: number): [number, number][] => {
    const right = halfSection({ ...cutAt(section, from), half: section.half - inset, top: section.top - inset });
    return [...right, ...right.slice(0, -1).reverse().map(([z, y]): [number, number] => [-z, y])];
  };
  const out = Math.sign(end);
  const piece = (from: number, to: number, inset: number): THREE.BufferGeometry => {
    const ends = [end + out * from, end + out * to];
    return prism(ring(inset, foot), Math.min(...ends), Math.max(...ends));
  };
  kit.add(paint(colour), piece(0, 0.55, 0.22), piece(0.55, 1, 0.5), piece(1, 1.56, 0.22));
  kit.add(paint(dark), box(1.5, foot - 2.4, section.half * 1.62, end + out * 0.75, (foot + 2.4) / 2, 0));
}

// ---------------------------------------------------------------------------
// Lettering and emblems

/** The three letters of the emblem as strokes, each a line of points from the letter's left edge, with 1 for the height. */
const LETTERS: Line[] = [
  [[0.8, 0.87], [0.52, 0.87], [0.3, 0.8], [0.18, 0.65], [0.14, 0.5], [0.18, 0.35], [0.3, 0.2], [0.52, 0.13], [0.8, 0.13]],
  [[1.17, 0], [1.17, 0.88], [1.66, 0.88], [1.8, 0.8], [1.83, 0.69], [1.77, 0.56], [1.62, 0.5], [1.17, 0.5]],
  [[1.55, 0.5], [1.83, 0]],
  [[2.3, 0], [2.3, 1]],
  [[2.94, 0], [2.94, 1]],
  [[2.3, 0.53], [2.94, 0.53]],
];
/** How many letter heights the three of them take, side by side. */
const SPAN = 3.09;

/** The rails that sweep past them, as parts of the emblem's own width and in heights of a letter. */
const SWEEP: Line[] = [
  [[0.05, 1.15], [0.25, 1.15], [0.46, 1], [0.47, 0.85], [0.42, 0.64], [0.25, 0.58], [0, 0.58], [-0.02, 0.76], [0.24, 0.76], [0.36, 0.88], [0.31, 1], [0.22, 1.06], [0.02, 1.06]],
  [[0.24, 1.21], [0.32, 1.24], [0.49, 1.09], [0.61, 0.88], [0.66, 0.73], [0.63, 0.48], [0.49, 0.27], [0.25, -0.03], [0.14, 0.18], [0.39, 0.36], [0.51, 0.55], [0.58, 0.76], [0.53, 0.94], [0.41, 1.12]],
  [[0.42, 1.18], [0.56, 1.06], [0.69, 0.88], [0.78, 0.7], [0.83, 0.48], [0.76, 0.21], [0.59, -0.27], [0.42, -0.18], [0.61, 0.15], [0.69, 0.39], [0.73, 0.61], [0.64, 0.85], [0.51, 1.06]],
  [[0.47, 1.18], [0.64, 1.06], [0.81, 0.91], [0.95, 0.7], [1, 0.45], [1.02, 0.15], [0.88, -0.18], [0.73, -0.27], [0.85, 0.15], [0.86, 0.39], [0.85, 0.64], [0.76, 0.85]],
];

/**
 * CRH and the rails beside it, which lead towards the nose on either side of the train. `x0` is where the
 * lettering begins and `x1` where it ends, `x2` and `x3` the same for the rails, all from the rear end.
 */
export function emblem(pen: SidePen, [x0, x1, x2, x3]: readonly [number, number, number, number], foot: number, high: number, thick: number, colours: readonly [string, string]): void {
  const wide = (x1 - x0) / SPAN;
  for (const stroke of LETTERS) {
    pen.line(stroke.map(([u, v]) => [pen.far ? x1 - u * wide : x0 + u * wide, foot + v * high] as const), thick, colours[0]);
  }
  for (const rail of SWEEP) {
    // out along one side of it, and back along the other
    const end = rail.length > 13 ? 8 : 7;
    const line = [...curve(rail.slice(0, end), 4), ...curve(rail.slice(end), 4)];
    pen.poly(line.map(([u, v]) => [x2 + u * (x3 - x2), foot + v * high] as const), colours[1]);
  }
  pen.quiet(x0 - 0.4, x3 + 0.4, foot - 0.32 * high, foot + 1.3 * high);
}

/** The sign of the railways, a rail under an arch, `high` tall. */
export function railSign(pen: SidePen, x: number, foot: number, high: number, wide: number, colour: string): void {
  const thick = high * 0.062;
  const arch = Array.from({ length: 15 }, (_, i) => {
    const a = -0.95 + ((Math.PI + 1.9) * i) / 14;
    return [x + wide * 0.5 * Math.cos(a), foot + high * (0.6 + 0.38 * Math.sin(a))] as const;
  });
  pen.line(arch, thick, colour);
  pen.line([[x, foot], [x, foot + high * 0.62]], thick, colour);
  pen.fill(x - wide * 0.17, x + wide * 0.17, foot + high * 0.5, foot + high * 0.68, colour);
  pen.fill(x - wide * 0.34, x + wide * 0.34, foot, foot + high * 0.09, colour);
  pen.quiet(x - wide * 0.6, x + wide * 0.6, foot - 0.1, foot + high + 0.1);
}

/** Lettering drawn out lengthwise to `wide` times its breadth, so that it reads well from a platform along which one looks. `bold` thickens its strokes by that part of its size. */
export function drawnOut(pen: SidePen, text: string, x: number, y: number, size: number, wide: number, colour: string, face: Face, bold = 0): void {
  const [w, h, px] = [size * 1.3 * text.length, size * 1.3, 48];
  const { canvas, ctx } = sheet(w, h, px);
  for (const by of bold ? [-0.5, 0.5] : [0]) letter(ctx, text, w / 2 + by * bold * size, h / 2, size, colour, undefined, face);
  const on = pen.canvas.getContext('2d');
  if (!on) return;
  const m = on.getTransform();
  const at = pen.far ? pen.width - x : x;
  on.save();
  on.setTransform(1, 0, 0, 1, 0, 0);
  on.drawImage(canvas, (at - (w * wide) / 2) * m.a + m.e, (y + h / 2) * m.d - pen.low * m.d + m.f, w * wide * m.a, h * m.a);
  on.restore();
  pen.quiet(x - (w * wide) / 2.4, x + (w * wide) / 2.4, y - h / 2.2, y + h / 2.2);
}

// ---------------------------------------------------------------------------
// On the roof

/** The section of a hood on a roof: `half` wide where it stands on it, at `foot`, and flat on top. */
export interface Slice {
  x: number;
  half: number;
  foot: number;
  /** Half the width of the flat top, and its height. */
  flat: number;
  top: number;
}

/** A hood on the roof through its sections, given from the rear forwards. Its rear end is upright. */
export function hood(slices: Slice[]): THREE.BufferGeometry {
  const row = ({ x, half, foot, flat, top }: Slice): [number, number, number][] => [
    [x, foot, half], [x, foot + (top - foot) * 0.5, half - (half - flat) * 0.4], [x, top - (top - foot) * 0.08, flat + (half - flat) * 0.12], [x, top, flat],
    [x, top, -flat], [x, top - (top - foot) * 0.08, -flat - (half - flat) * 0.12], [x, foot + (top - foot) * 0.5, -half + (half - flat) * 0.4], [x, foot, -half],
  ];
  const first = slices[0];
  return loft([row({ ...first, top: first.foot, flat: first.half }), ...slices.map(row)], 0.7);
}

/** An insulator lying at a slant with its ribs, from one point to another. */
export function insulator(kit: Assembly, from: readonly [number, number, number], to: readonly [number, number, number], thick = 0.42, colour = SILICONE): void {
  kit.add(colour, bar(from, to, thick));
  const ribs = Math.max(Math.round(Math.hypot(...from.map((v, i) => to[i] - v)) / 0.55), 2);
  for (let i = 0; i < ribs; i++) {
    const t = (i + 0.5) / ribs;
    kit.add(colour, box(thick * 1.9, 0.2, thick * 1.9, ...(from.map((v, k) => v + (to[k] - v) * t) as [number, number, number])));
  }
}

/** An insulator standing on `foot`, with its ribs and a cap. */
export function post(kit: Assembly, x: number, foot: number, z: number, high: number, colour = SILICONE): void {
  kit.add(colour, rod(0.45, high, 'y', x, foot + high / 2, z, 10));
  const ribs = Math.round(high / 0.48);
  for (let i = 0; i < ribs; i++) kit.add(colour, rod(0.72, 0.16, 'y', x, foot + ((i + 0.5) * high) / ribs, z, 12));
  kit.add(M.grille, rod(0.4, 0.4, 'y', x, foot + high + 0.1, z, 10));
}

/** Where the cable along the roof leaves for the next car: a post with a cap, an insulator that slants down from it, and the cable. */
export function cableEnd(kit: Assembly, x: number, roof: number, end: 1 | -1, reach: number): void {
  kit.add(SILICONE, rod(0.42, 2.1, 'y', x, roof + 0.9, 0, 10));
  for (let i = 0; i < 4; i++) kit.add(SILICONE, rod(0.68, 0.16, 'y', x, roof + 0.45 + i * 0.45, 0, 12));
  kit.add(M.grille, rod(0.8, 0.9, 'y', x, roof + 2.4, 0, 12, 0.6));
  insulator(kit, [x + end * 0.5, roof + 2.1, 0.7], [x + end * 1.4, roof + 0.9, 3.4]);
  kit.add(M.grille, bar([x + end * 1.4, roof + 0.9, 3.4], [x + end * (reach - 0.8), roof + 0.5, 3.6], 0.36), bar([x + end * (reach - 0.8), roof + 0.5, 3.6], [x + end * (reach + 1.5), roof + 0.1, 3.4], 0.36));
}

/** A stub of an aerial with the outline of a fin. */
export const fin = (kit: Assembly, x: number, roof: number, z = 0): void => {
  kit.add(M.light, slabUp([[x - 0.8, roof - 0.3], [x + 0.7, roof - 0.3], [x + 0.15, roof + 0.9], [x - 0.45, roof + 0.9]], 0.17, z));
};

/**
 * A single-arm pantograph that is down: its arms lie on each other and the pan on the roof behind them.
 * The knee points `towards` one end of the car, as that of a raised one does.
 */
export function folded(kit: Assembly, x: number, top: number, towards: 1 | -1 = 1): void {
  const at = (along: number): number => x + towards * along;
  for (const dx of [-3.4, 3.4]) for (const z of [-2.6, 2.6]) kit.add(M.insulator, rod(0.45, 1, 'y', x + dx, top + 0.4, z, 8));
  kit.add(M.steel, box(7.2, 0.35, 5.6, x, top + 1, 0), bar([at(-2.6), top + 1.4, 0], [at(8.6), top + 2, 0], 0.55), bar([at(8.6), top + 2, 0], [at(-1.8), top + 2.6, 0], 0.4), box(2.2, 0.24, 0.5, at(-1.8), top + 2.74, 0));
  for (const dx of [-2.7, -0.9]) {
    kit.add(M.steel, box(0.32, 0.28, 8.2, at(dx), top + 2.8, 0));
    for (const z of [-1, 1]) kit.add(M.steel, bar([at(dx), top + 2.8, z * 4.1], [at(dx), top + 1.7, z * 5.4], 0.24));
  }
}
