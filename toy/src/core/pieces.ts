import { type PathDef, tightest } from './path';
import { DOUBLE, SINGLE } from './parts/ground';
import { LEVEL, type PieceDef, portsOf } from './parts/kit';
import { CROSSINGS, POINTS } from './parts/points';
import { BRIDGES, TUNNELS, VIADUCTS } from './parts/raised';
import { STREET } from './parts/street';

/** Every piece of track there is: those in the parts box, and the same laid on a slope. What they are is in parts/. */

export { BUFFER_DEPTH, LEVEL, SPACING } from './parts/kit';
export type { Bed, Bridge, Frame, Model, PieceDef, Tint } from './parts/kit';

export const PIECES: PieceDef[] = [...SINGLE, ...POINTS, ...CROSSINGS, ...DOUBLE, ...STREET, ...VIADUCTS, ...BRIDGES, ...TUNNELS];

const BY_ID = new Map(PIECES.map((p) => [p.id, p]));

/** Is it a bridge of steel? The track lies on its floor then, without any ballast, and everything on it rings. */
export const isSteel = ({ frame }: Pick<PieceDef, 'frame'>): boolean => !!frame && !['viaduct', 'tunnel', 'arch'].includes(frame);

/** The path that has a port of a piece at one of its ends. There may be more than one with points in it: this is the first. */
export const pathAt = ({ paths }: PieceDef, port: number): PathDef | undefined => paths.find(({ a, b }) => a === port || b === port);

// ---------------------------------------------------------------------------
// Slopes

/** A slope gains one step of TOMIX's piers, 5 mm, in the length of a straight of 140: about 1 in 28. */
export const GRADE = 5 / 140;

/** Between the name of a piece and the height it gains, in the name of the same piece on a slope. */
const ON_SLOPE = '^';

const PLAIN: readonly PieceDef['kind'][] = ['straight', 'curve', 'double'];

/** Plain track can lie on a slope: nothing with points in it, and nothing that is built to be level. */
export const canSlope = ({ kind, frame, bed }: PieceDef): boolean => !frame && PLAIN.includes(kind) && (!bed || bed === 'pc' || bed === 'slab');

/** The piece as it comes out of the box, if this is one on a slope. */
export const levelForm = (def: PieceDef): PieceDef => (def.rise ? getDef(def.id.split(ON_SLOPE)[0]) : def);

/** The same piece with its far end so much higher than the near one, or lower. It is no part of its own: any plain piece is laid like this on piers of growing height. */
function tilted(flat: PieceDef, rise: number): PieceDef {
  const paths = flat.paths.map((path) => ({ ...path, grade: rise / path.len }));
  return { ...flat, id: `${flat.id}${ON_SLOPE}${rise}`, paths, ports: portsOf(paths), rise };
}

/** No lower than the table and no higher than a viaduct. */
function find(id: string): PieceDef | undefined {
  const known = BY_ID.get(id);
  if (known) return known;
  const [name, gain, ...more] = id.split(ON_SLOPE);
  const flat = BY_ID.get(name);
  const rise = Number(gain);
  if (!flat || !canSlope(flat) || more.length || !gain || !(Math.abs(rise) > 0 && Math.abs(rise) <= LEVEL) || `${rise}` !== gain) return undefined;
  const def = tilted(flat, rise);
  BY_ID.set(id, def);
  return def;
}

export function isPieceId(id: string): boolean {
  return !!find(id);
}

export function getDef(id: string): PieceDef {
  const def = find(id);
  if (!def) throw new Error(`unknown track piece "${id}"`);
  return def;
}

/** A plain piece laid so that the line gains so much height on its way from the end `via` to the other one, or loses it if that is less than nothing. */
export const climbing = (flat: PieceDef, via: number, gain: number): PieceDef =>
  // laid by its far end, a piece that climbs away from the joint falls from its near end to the far one
  getDef(`${flat.id}${ON_SLOPE}${+((pathAt(flat, via)?.a === via ? 1 : -1) * gain).toFixed(3)}`);

/**
 * The piece to lay where the line is to climb (`slope` 1) or to fall (-1) from
 * the height `from` of the end that it joins by its port `via`: the same piece
 * on a slope. It gains a step of the piers in every 140 mm, and less where
 * that would take it above a viaduct or under the table.
 */
export function sloped(def: PieceDef, via: number, slope: number, from: number): PieceDef {
  const flat = levelForm(def);
  if (!slope || !canSlope(flat)) return flat;
  const gain = Math.min(GRADE * flat.paths[0].len, slope > 0 ? LEVEL - from : from);
  return gain < 0.01 ? flat : climbing(flat, via, Math.sign(slope) * gain);
}

/** The radius of the tightest curve on any way through a piece. Infinity if all of them are straight. */
export const tightestOf = ({ paths }: PieceDef): number => Math.min(...paths.map(tightest));
