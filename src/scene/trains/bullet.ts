import type * as THREE from 'three';
import { type Assembly, box } from '../drawing/build';
import { paint } from '../drawing/ink';
import { type SidePen, type Station, singleArm, slabUp, stationAt } from './kit';

/**
 * What the trains of the Shinkansen have in common, at 1:160, and the fast trains of China after them. `d` is a
 * distance back from the tip of the nose.
 */

const PITCH = 15.6; // 2.5 m between axles
export const BULLET_BOGIE = { base: PITCH, wheel: 2.69, frame: 'slim' } as const;

/** Lengths of a middle car, and of the overhang behind its last pivot. */
export const MIDDLE = 156.2;
const REAR = 23.4;

export const st = (d: number, top: number, bottom: number, half: number, belt: number, e: number, tuck = 0.8): Station => ({
  d,
  top,
  bottom,
  half,
  belt,
  e,
  tuck,
});

type Line = ReadonlyArray<readonly [d: number, y: number]>;

/** The height of a line of points at `d`. */
export function along(line: Line, d: number): number {
  const i = line.findIndex(([x]) => x >= d);
  if (i < 0) return line[line.length - 1][1];
  if (!i) return line[0][1];
  const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]];
  return y0 + ((y1 - y0) * (d - x0)) / (x1 - x0);
}

/** The same body with a skirt that reaches down to `line` from the first of its points to the last. */
export function skirted(stations: Station[], line: Line): Station[] {
  const [first, last] = [line[0][0], line[line.length - 1][0]];
  const corners = line.filter(([d]) => !stations.some((s) => Math.abs(s.d - d) < 0.05)).map(([d]) => stationAt(stations, d));
  return [...stations, ...corners]
    .sort((a, b) => a.d - b.d)
    .map((s) => ({ ...s, hem: s.d < first || s.d > last ? 0 : Math.max(s.bottom - along(line, s.d), 0) }));
}

/** The same body cut away from underneath along `line`, from the first of its points to the last. Its sides keep their curve. */
export function cutaway(stations: Station[], line: Line): Station[] {
  const [first, last] = [line[0][0], line[line.length - 1][0]];
  const corners = line.filter(([d]) => !stations.some((s) => Math.abs(s.d - d) < 0.05)).map(([d]) => stationAt(stations, d));
  return [...stations, ...corners]
    .sort((a, b) => a.d - b.d)
    .map((s) => {
      if (s.d < first || s.d > last) return s;
      const bottom = along(line, s.d);
      return { ...s, bottom, tuck: s.tuck * ((s.belt - bottom) / (s.belt - s.bottom)) ** 2 };
    });
}

/** A smooth curve through a few points, as a line of many. */
export function curve(points: Line, per = 6): [number, number][] {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)];
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const w = [-t * (1 - t) ** 2, 2 - 5 * t ** 2 + 3 * t ** 3, t + 4 * t ** 2 - 3 * t ** 3, -(t ** 2) * (1 - t)];
      out.push([0, 1].map((c) => (w[0] * p[c] + w[1] * a[c] + w[2] * b[c] + w[3] * q[c]) / 2) as [number, number]);
    }
  }
  return [...out, [...at(points.length - 1)] as [number, number]];
}

/** The same for an outline that comes back to where it began. */
export function ring(points: Line, per = 4): [number, number][] {
  const round = [points[points.length - 1], ...points, points[0], points[1]];
  return curve(round, per).slice(per, -per - 1);
}

export interface Belly {
  colour: string;
  length: number;
  /** Half the width of the body above it. */
  half: number;
  /** From the tip of the nose to the first pivot, on a driving car. Its nose covers what is in front of there. */
  front?: number;
  /** From the rear end to the last pivot, and from the front one on a middle car. */
  rear?: number;
  low?: number;
  /** Lower edge of the covers over the bogies, on trains that have them. */
  over?: number;
}

/** The covers over the gear under the floor, and over the bogies. */
export function belly(kit: Assembly, { colour, length, half, front, rear = REAR, low = 1.9, over }: Belly): void {
  const skirt = paint(colour);
  const reach = PITCH / 2 + 4.4;
  const lead = length / 2 - (front ?? rear);
  const trail = rear - length / 2;
  const hang = (from: number, to: number) => kit.add(skirt, box(to - from, 5 - low, half * 2 - 1.7, (from + to) / 2, (low + 5) / 2, 0));
  hang(trail + reach, lead - reach);
  hang(-length / 2 + 0.6, trail - reach);
  if (front === undefined) hang(lead + reach, length / 2 - 0.6);
  if (over === undefined) return;
  for (const x of front === undefined ? [trail, lead] : [trail]) {
    const cover: [number, number][] = [
      [x - reach, low], [x - reach + 1.8, over], [x + reach - 1.8, over], [x + reach, low], [x + reach, 5], [x - reach, 5],
    ];
    for (const z of [-1, 1]) kit.add(skirt, slabUp(cover, 0.25, z * (half - 1.1)));
  }
}

/** The outline of a prow from above: rounded, `half` wide to either side, its tip at x and its corners `depth` behind. */
export function prow(x: number, depth: number, half: number, back: number): [number, number][] {
  const line: [number, number][] = [[x - back, half]];
  for (let i = 0; i <= 20; i++) {
    const a = (Math.PI * i) / 20;
    line.push([x - depth * (1 - Math.sin(a) ** 0.9), half * Math.cos(a)]);
  }
  return [...line, [x - back, -half]];
}

/** A pantograph at x between two upright walls that keep its noise in. Points of a wall are from the pantograph, and above the rail. */
export function walled(kit: Assembly, colour: string, x: number, top: number, wall: Line, out: number, reach = 6.6): void {
  for (const z of [-out, out]) kit.add(paint(colour), slabUp(wall.map(([dx, y]) => [x + dx, y] as const), 0.3, z));
  singleArm(kit, x, top, 1, reach);
}

export const GLASS = paint('#20272c');
export const PANE = paint('#56666c');
/** Window rubber, and the grey of door seams on a white body. */
export const RUBBER = '#30343a';
export const SEAM = '#9aa0a6';

/** A row of the small windows modern Shinkansen have, one to each row of seats. */
export function row(pen: SidePen, start: number, count: number, pitch: number, wide: number, y0: number, y1: number, r = 1.1): void {
  for (let i = 0; i < count; i++) pen.pane(start + i * pitch, start + i * pitch + wide, y0, y1, r, RUBBER, 0.14);
}

/** A plug door between y0 and y1 with its window. */
export function door(pen: SidePen, x0: number, x1: number, y0: number, y1: number, glass: readonly [y0: number, y1: number], seam = SEAM, wide = 2.4): void {
  const x = (x0 + x1) / 2;
  pen.seam(x0, x1, y0, y1, seam, 0.16);
  pen.pane(x - wide / 2, x + wide / 2, glass[0], glass[1], 0.8, RUBBER, 0.12);
}

/** Move something laid on a body a little further out, so that it covers what was laid there before. */
export const over = (shape: THREE.BufferGeometry, by = 0.05): THREE.BufferGeometry => shape.translate(by, by, 0);
