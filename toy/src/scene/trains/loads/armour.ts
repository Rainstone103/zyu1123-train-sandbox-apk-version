import { type Paint, paint } from '../../drawing/ink';
import type { Site } from '../../scenery/kit/site';
import { flanks, hull, wheels } from '../../scenery/kit/vehicles';

/**
 * Armour as it travels by rail: hatches shut, the gun held fast, and the
 * aerial laid down because of the wires over the track. It is modelled after
 * kinds that did travel so, and bears neither numbers nor badges. As with everything that drives, the nose is towards the viewer, and
 * outlines are given along it and up.
 */

const TRACK = paint('#5a554d');
const DARK = paint('#46423c', 'bare');
const LAMP = paint('#e9e2cc', 'bare');

/** Tracks on both sides: a belt round the wheels, which show on its outside. `ends` are the two higher wheels, in front and behind. */
export function tracks(b: Site, coat: Paint, half: number, wide: number, road: readonly number[], r: number, ends: readonly [front: number, rear: number], top: number): void {
  const [front, rear] = ends;
  const [first, last] = [Math.max(...road), Math.min(...road)];
  const belt: [number, number][] = [[last, 0], [first, 0], [front + 1.4, top - 4], [front + 2.2, top - 2.2], [front + 1.2, top - 0.4], [front - 1, top], [rear + 1, top], [rear - 1.2, top - 0.4], [rear - 2.2, top - 2.2], [rear - 1.4, top - 4]];
  b.at(0, 0, 0, () => {
    for (const s of [-1, 1]) b.prism(TRACK, belt, s > 0 ? half - wide : -half, s > 0 ? half : wide - half);
  }, -Math.PI / 2);
  flanks(b, half, (side) => {
    // what one looks into between the upper run and the wheels
    side.shape(DARK, [[last - 1, 1.2], [first + 1, 1.2], [front, top - 3], [front - 0.4, top - 1.2], [rear + 0.4, top - 1.2], [rear, top - 3]], 0.06);
    for (const x of road) side.disc(TRACK, x, r + 0.5, r + 0.25, 0.1, 16).disc(coat, x, r + 0.5, r, 0.16, 16).disc(TRACK, x, r + 0.5, r * 0.36, 0.2, 10);
    for (const x of ends) side.disc(coat, x, top - 2.2, 1.9, 0.16, 14).disc(TRACK, x, top - 2.2, 0.8, 0.2, 10);
  });
}

/** The guards over the front of the tracks, bent down before them: from a height at `from` along it to a lower one. */
function mudguards(b: Site, coat: Paint, half: number, wide: number, from: number, top: number): void {
  b.at(0, 0, 0, () => {
    for (const s of [-1, 1]) b.prism(coat, [[from, top - 0.4], [from + 2.1, top - 1.5], [from + 3, top - 3.3], [from + 3.4, top - 3.2], [from + 2.5, top - 1.1], [from, top]], s > 0 ? half - wide : -half, s > 0 ? half : wide - half);
  }, -Math.PI / 2);
}

/** A gun barrel from the front of a turret, with whatever is thicker on it: from, to, and how thick. */
function gun(b: Site, coat: Paint, v: number, from: number, to: number, r: number, sleeves: readonly [from: number, to: number, r: number][]): void {
  b.rod(coat, [0, v, from], [0, v + 0.4, to], r, { to: r * 0.8, sides: 9, casts: true });
  const at = (w: number): number => v + (0.4 * (w - from)) / (to - from);
  for (const [a, c, thick] of sleeves) b.rod(coat, [0, at(a), a], [0, at(c), c], thick, { sides: 9, casts: true });
}

/** A machine gun on the ring of a hatch. */
function hatchGun(b: Site, coat: Paint, u: number, v: number, w: number): void {
  b.rod(coat, [u, v, w], [u, v + 0.8, w], 1.7, { sides: 12, casts: true });
  b.rod(DARK, [u, v + 0.8, w + 1], [u, v + 2.4, w + 1.2], 0.18).rod(DARK, [u, v + 2.4, w - 0.8], [u, v + 2.7, w + 6], 0.22).block(DARK, u - 0.35, u + 0.35, v + 2, v + 2.9, w - 1.2, w + 1.4, false);
}

/** The Japanese tank of the sixties: six wheels a side with rollers above them, and a turret that is long behind. */
export function tank61(b: Site, colour: string): void {
  const coat = paint(colour);
  const half = 9.3;
  tracks(b, coat, half, 3.3, [13.8, 8.3, 2.8, -2.7, -8.2, -13.7], 2.35, [18.2, -18.4], 7.1);
  hull(b, coat, [[-20.6, 2.4], [16.4, 2.4], [20.8, 5.2], [16.2, 8.9], [-20.6, 8.9]], half - 3.4);
  // guards over the tracks, with boxes for tools on them
  b.at(0, 0, 0, () => b.block(coat, -20.9, 18.4, 7.3, 7.7, -half - 0.1, half + 0.1), -Math.PI / 2);
  mudguards(b, coat, half + 0.1, 3.5, 18.3, 7.7);
  flanks(b, half, (side) => {
    side.rect(coat, -20.6, 18.8, 6.5, 7.3, 0.12);
    side.rect(DARK, -7, -6.8, 6.6, 7.2, 0.16).rect(DARK, 5.6, 5.8, 6.6, 7.2, 0.16);
  });
  for (const s of [-1, 1]) {
    for (const [w0, w1] of [[-18, -10.6], [-9.4, -2.6], [4.6, 10.8]]) b.block(coat, s * 7.6 - 1.4, s * 7.6 + 1.4, 7.7, 9.7, w0, w1);
    b.rod(LAMP, [s * 5, 9.3, 15.8], [s * 5, 9.3, 16.6], 0.75, { sides: 10 });
    b.rod(DARK, [s * 3.9, 6.3, 19.7], [s * 3.9, 6.3, 20.6], 0.5);
  }
  // grilles over the engine
  for (let i = 0; i < 4; i++) b.block(DARK, -4.6, 4.6, 8.9, 9.1, -19 + i * 1.5, -18.2 + i * 1.5, false);
  b.ball(coat, 0, 9.1, 1.6, 6.5, 5.1, 8.4, { round: 18, rows: 8, casts: true });
  b.at(0, 0, 0, () => b.prism(coat, [[-13.4, 10], [-4, 9.3], [-3, 13.4], [-12.4, 13]], -4.5, 4.5), -Math.PI / 2);
  b.block(coat, -1.9, 1.9, 10.2, 12.8, 8, 10.4);
  gun(b, coat, 11.5, 9.4, 30.6, 0.72, [[9.4, 12, 1.05], [24.4, 26.8, 1.05]]);
  // the brake at its muzzle turns the gases to both sides
  b.block(coat, -1.7, 1.7, 11.2, 12.6, 30.2, 31.9);
  hatchGun(b, coat, 2.7, 13.6, -0.8);
  b.rod(coat, [-2.9, 13.2, -1], [-2.9, 13.8, -1], 1.5, { sides: 12 });
  b.rod(DARK, [-4, 13.2, -12.2], [-3.4, 13.8, -3.2], 0.14);
}

/** The Chinese tank of the fifties: five wheels a side, the first of them set apart, and a turret like a bowl turned over. */
export function tank59(b: Site, colour: string): void {
  const coat = paint(colour);
  const half = 9.6;
  tracks(b, coat, half, 3.5, [12.4, 6, 0.6, -4.8, -10.2], 2.6, [16, -15.8], 6.3);
  hull(b, coat, [[-18.6, 2.4], [14, 2.4], [18.7, 4.8], [14.4, 8.1], [-18.2, 8.1]], half - 3.6);
  b.at(0, 0, 0, () => b.block(coat, -18.7, 16.4, 6.5, 6.9, -half - 0.1, half + 0.1), -Math.PI / 2);
  mudguards(b, coat, half + 0.1, 3.7, 16.3, 6.9);
  flanks(b, half, (side) => side.rect(coat, -18.4, 16.4, 5.9, 6.5, 0.12));
  for (const s of [-1, 1]) {
    // flat drums for fuel on one guard, boxes on the other
    for (const [w0, w1] of s > 0 ? [[-15.4, -8.4], [-7.4, -0.6], [3.4, 9.6]] : [[-15.4, -10], [-9, -4], [0.8, 8.8]]) b.block(coat, s * 7.9 - 1.5, s * 7.9 + 1.5, 6.9, 8.7, w0, w1);
    b.rod(DARK, [s * 3.7, 5.8, 17.7], [s * 3.7, 5.8, 18.6], 0.5);
  }
  b.rod(LAMP, [5, 8.7, 13.6], [5, 8.7, 14.4], 0.8, { sides: 10 });
  for (let i = 0; i < 4; i++) b.block(DARK, -4.8, 4.8, 8.1, 8.3, -17 + i * 1.5, -16.2 + i * 1.5, false);
  // drums at the back
  for (const s of [-1, 1]) b.rod(coat, [s * 0.4, 8, -20.2], [s * 5.4, 8, -20.2], 1.8, { sides: 12, casts: true });
  b.ball(coat, 0, 8, 1.4, 6.9, 5.4, 7.6, { round: 20, rows: 9, casts: true });
  b.block(coat, -1.5, 1.5, 9.2, 11.8, 7, 9);
  gun(b, coat, 10.6, 8, 32.4, 0.66, [[8, 10.4, 1], [29.2, 32.4, 1.02]]);
  hatchGun(b, coat, 2.6, 12.7, -0.4);
  b.rod(coat, [-2.8, 12.4, -0.6], [-2.8, 13.4, -0.6], 1.7, { sides: 12, casts: true });
  // rails that soldiers hold on to
  for (const s of [-1, 1]) b.rod(DARK, [s * 5.9, 10.9, 3.6], [s * 6.1, 10.9, -2.4], 0.16);
}

/** The Japanese carrier on eight wheels. */
export function carrier96(b: Site, colour: string): void {
  const coat = paint(colour);
  const half = 8;
  hull(b, coat, [[-22.4, 4], [18.4, 3.4], [22.6, 5.8], [22.2, 7.4], [-22.6, 7.4]], half);
  // above the wheels its walls lean inwards
  const [low, high] = [7.4, 12.2];
  const [w0, w1, w2] = [-22.6, 14.4, 22.2];
  const inner = half - 1.3;
  b.facet(coat, [[half, low, w2], [half, low, w0], [inner, high, w0], [inner, high, w1]]);
  b.facet(coat, [[-half, low, w0], [-half, low, w2], [-inner, high, w1], [-inner, high, w0]]);
  b.facet(coat, [[-half, low, w2], [half, low, w2], [inner, high, w1], [-inner, high, w1]]);
  b.facet(coat, [[half, low, w0], [-half, low, w0], [-inner, high, w0], [inner, high, w0]]);
  b.facet(coat, [[-inner, high, w1], [inner, high, w1], [inner, high, w0], [-inner, high, w0]]);
  wheels(b, half, 3.5, [15.2, 5.4, -5.8, -15.4], 2.4, coat);
  flanks(b, half, (side) => {
    side.rect(coat, -21, 20.4, 7.1, 7.7, 0.15);
    for (const [x0, x1] of [[-13, -8], [0, 4.4]]) side.rect(DARK, x0, x1, 7.9, 8.1, 0.2);
  });
  for (const s of [-1, 1]) {
    b.block(DARK, s * 5.9 - 0.9, s * 5.9 + 0.9, 7.8, 9, 20.4, 21.4, false).rod(LAMP, [s * 5.9, 8.4, 21.2], [s * 5.9, 8.4, 21.9], 0.6, { sides: 10 });
    b.block(coat, s * 4.6 - 1.5, s * 4.6 + 1.5, high, high + 0.5, -20, -13.6, false).block(coat, s * 4.6 - 1.5, s * 4.6 + 1.5, high, high + 0.5, -12.4, -6, false);
  }
  b.rod(coat, [-3.6, high, 10.6], [-3.6, high + 0.7, 10.6], 1.8, { sides: 12 });
  hatchGun(b, coat, 2.2, high, 5);
  b.rod(DARK, [6.4, high + 0.2, -21.6], [6.4, high + 0.2, -9.4], 0.14);
}

/** The Chinese carrier on tracks: a box with a slanting nose. */
export function carrier63(b: Site, colour: string): void {
  const coat = paint(colour);
  const half = 9.2;
  tracks(b, coat, half, 2.3, [10.4, 3.6, -3.4, -10.2], 2.5, [13.6, -13.8], 5.9);
  hull(b, coat, [[-16.6, 2.6], [13, 2.6], [17.1, 5.4], [10, 11.4], [-16.8, 11.4], [-17, 5.8]], half - 2.4);
  b.at(0, 0, 0, () => b.prism(coat, [[-17, 6.1], [15.4, 6.1], [15, 6.7], [9.6, 11.2], [-16.8, 11.2]], -half, half), -Math.PI / 2);
  flanks(b, half, (side) => {
    side.rect(coat, -16.4, 14, 5.1, 6.1, 0.2);
    for (const x of [-9, 0]) side.disc(DARK, x, 9.4, 0.7, 0.14, 10);
  });
  for (const s of [-1, 1]) b.rod(LAMP, [s * 6.4, 8.8, 12.4], [s * 6.4, 8.8, 13.2], 0.7, { sides: 10 });
  b.block(coat, 1.4, 6, 11.4, 11.9, -13.6, -7, false).block(coat, -6, -1.4, 11.4, 11.9, -13.6, -7, false);
  b.rod(coat, [5.2, 11.4, 6], [5.2, 12.1, 6], 1.7, { sides: 12 });
  hatchGun(b, coat, -2.2, 11.4, 2);
}
