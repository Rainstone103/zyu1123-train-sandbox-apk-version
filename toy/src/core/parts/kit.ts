import { DEG, type Pose, normAngle, pose } from '../math';
import { NO_PORT, type PathDef, layPath, pathPoseAt } from '../path';

/** What a piece of track is, and what the lists of parts in this folder are put together with. */

/** A joint where another piece can connect. */
export interface PortDef {
  /** Position in the piece's own frame; the heading points out of the piece. */
  pose: Pose;
}

/** What TOMIX calls the part that a piece is the size of, and its number in their catalogue. */
export interface Model {
  name: string;
  no: string;
}

/**
 * What the rails lie on, where that is not ballast with wooden sleepers:
 * ballast with sleepers of concrete, slabs of concrete, or the surface of a
 * street, which is paved, laid with setts, or grown over with grass.
 */
export type Bed = 'pc' | 'slab' | 'paved' | 'setts' | 'lawn';

/** Bridges. The track runs between the two sides of the first four, and on top of all the others. */
export type Bridge = 'truss' | 'bowed' | 'pony' | 'through' | 'trough' | 'girder' | 'decktruss' | 'arch';

/** What carries the track, where that is more than its own bed: the deck of a viaduct, a bridge, or a hill with a tunnel through it. */
export type Frame = 'viaduct' | 'tunnel' | Bridge;

export type Tint = 'red' | 'blue' | 'green' | 'brown';

export interface PieceDef {
  id: string;
  /** `double` is two tracks side by side in one piece. */
  kind: 'straight' | 'curve' | 'turnout' | 'crossing' | 'stop' | 'double';
  ports: PortDef[];
  paths: PathDef[];
  /** A piece with points in it: the paths that are open in each of the ways the points can lie. */
  states?: number[][];
  /** What sort of points they are, if they are not the plain ones that branch off a straight. */
  form?: 'wye' | 'three-way' | 'curved' | 'slip' | 'scissors';
  /** Nominal dimensions, used for labels. Lengths in mm, angle in degrees. */
  length?: number;
  radius?: number;
  angle?: number;
  hand?: 'L' | 'R';
  bed?: Bed;
  /** How far the bed reaches to either side of the tracks on it, where it is wider than ballast. */
  half?: number;
  frame?: Frame;
  tint?: Tint;
  /** The piece that this one differs from in nothing but its colour. */
  like?: string;
  /** The height at which it lies when it is not joined to anything: viaducts and bridges come on piers. On the table unless given. */
  level?: number;
  /** How far a bridge hangs down below its track, where that leaves less room under it than a viaduct does. */
  depth?: number;
  /** A bridge of arches: how near to its ends its legs leave no room for a train below. */
  legs?: number;
  /** A tunnel: how far to either side of its tracks the hill reaches. */
  cover?: number;
  /** A piece on a slope: by how many millimetres its far end, port 1, lies higher than port 0. */
  rise?: number;
  model?: Model;
  /** The parts that it takes, by their ids, if there is none that it is itself: a tunnel is only a hill with other track in it. */
  takes?: readonly string[];
}

/** How much of the last piece of a line lies behind the face of its buffers. */
export const BUFFER_DEPTH = 9;
/** How high a viaduct stands above the table: the tallest pier of TOMIX's set, P10. */
export const LEVEL = 55;
/** Parallel tracks lie this far apart. */
export const SPACING = 37;

/** A part of Fine Track as the catalogue has it. */
export const fine = (name: string, no: string): Model => ({ name: `${name}(F)`, no });

/** Ports are read off the ends of the paths, so the two can never disagree. */
export function portsOf(paths: PathDef[]): PortDef[] {
  const ports: PortDef[] = [];
  for (const p of paths) {
    const { start } = p.bends[0];
    ports[p.a] ??= { pose: { ...start, h: normAngle(start.h + Math.PI) } };
    if (p.b === NO_PORT) continue;
    const end = pathPoseAt(p, p.len);
    ports[p.b] ??= { pose: { ...end, h: normAngle(end.h) } };
  }
  return ports;
}

type Rest = Omit<PieceDef, 'id' | 'kind' | 'ports' | 'paths'>;

const piece = (id: string, kind: PieceDef['kind'], paths: PathDef[], rest: Rest): PieceDef => ({ id, kind, ports: portsOf(paths), paths, ...rest });

export const straight = (id: string, length: number, rest: Rest = {}): PieceDef => piece(id, 'straight', [layPath(0, 1, [length])], { length, ...rest });

/** Bends left when entered from port 0. Entered from port 1 the same piece bends right. */
export const curve = (id: string, radius: number, angle: number, rest: Rest = {}): PieceDef =>
  piece(id, 'curve', [layPath(0, 1, [[radius, angle]])], { radius, angle, ...rest });

/** The end of a line. Its path runs only as far as the buffers, so a train stops there too. */
export const stop = (id: string, length: number, rest: Rest = {}): PieceDef => piece(id, 'stop', [layPath(0, NO_PORT, [length - BUFFER_DEPTH])], { length, ...rest });

/** Two straight tracks. The second (ports 2 and 3) lies to the right of the first (0 and 1). */
export const double = (id: string, length: number, rest: Rest = {}): PieceDef =>
  piece(id, 'double', [layPath(0, 1, [length]), layPath(2, 3, [length], pose(0, -SPACING))], { length, ...rest });

/** The same bent to the left: `radius` is that of the second track, on the outside. */
export const doubleCurve = (id: string, radius: number, angle: number, rest: Rest = {}): PieceDef =>
  piece(id, 'double', [layPath(0, 1, [[radius - SPACING, angle]]), layPath(2, 3, [[radius, angle]], pose(0, -SPACING))], { radius, angle, ...rest });

// ---------------------------------------------------------------------------
// Points and crossings

const turned = (hand: 'L' | 'R', degrees: number): number => (hand === 'L' ? degrees : -degrees);

/** Port 0 is the toe, port 1 the straight leg, port 2 the diverging leg. */
export function turnout(id: string, length: number, radius: number, angle: number, hand: 'L' | 'R', rest: Rest = {}): PieceDef {
  const paths = [layPath(0, 1, [length]), layPath(0, 2, [[radius, turned(hand, angle)]])];
  return piece(id, 'turnout', paths, { states: [[0], [1]], length, radius, angle, hand, ...rest });
}

/** Both legs diverge, the first to the left and the second to the right. */
export function wye(id: string, radius: number, angle: number, rest: Rest = {}): PieceDef {
  const paths = [layPath(0, 1, [[radius, angle]]), layPath(0, 2, [[radius, -angle]])];
  return piece(id, 'turnout', paths, { states: [[0], [1]], form: 'wye', radius, angle, ...rest });
}

/**
 * Three ways from one toe: straight on, off to the side of `hand` on the
 * radius `first`, and further on to the other side on the tighter radius
 * `second`. The two legs mirror each other where they end.
 */
export function threeWay(id: string, length: number, first: number, second: number, angle: number, hand: 'L' | 'R', rest: Rest = {}): PieceDef {
  const lead = (first - second) * Math.tan((angle * DEG) / 2);
  const paths = [
    layPath(0, 1, [length]),
    layPath(0, 2, [[first, turned(hand, angle)]]),
    layPath(0, 3, [lead, [second, -turned(hand, angle)], lead]),
  ];
  return piece(id, 'turnout', paths, { states: [[0], [1], [2]], form: 'three-way', length, radius: first, angle, hand, ...rest });
}

/** Both ways bend to the side of `hand`, the first on the wider radius `outer` and the second on `inner`. */
export function curvedTurnout(id: string, outer: number, inner: number, angle: number, hand: 'L' | 'R', rest: Rest = {}): PieceDef {
  const paths = [layPath(0, 1, [[outer, turned(hand, angle)]]), layPath(0, 2, [[inner, turned(hand, angle)]])];
  return piece(id, 'turnout', paths, { states: [[0], [1]], form: 'curved', radius: outer, angle, hand, ...rest });
}

/** The path of a second track through the middle of a straight one of `length`, which it leaves to the side of `hand`. */
function through(length: number, second: number, angle: number, hand: 'L' | 'R'): PathDef {
  const h = turned(hand, angle) * DEG;
  return layPath(2, 3, [second], pose((length - second * Math.cos(h)) / 2, (-second * Math.sin(h)) / 2, h));
}

/** Two straight tracks through one another. Nothing passes from the one (ports 0, 1) to the other (2, 3). */
export const crossing = (id: string, length: number, second: number, angle: number, hand: 'L' | 'R', rest: Rest = {}): PieceDef =>
  piece(id, 'crossing', [layPath(0, 1, [length]), through(length, second, angle, hand)], { length, angle, hand, ...rest });

/** A crossing with a way from either track over to the other. The points at both ends of it are thrown together: all ways straight on, or both of those across. */
export function slip(id: string, length: number, radius: number, angle: number, hand: 'L' | 'R', rest: Rest = {}): PieceDef {
  const second = length / Math.cos(angle * DEG);
  const cut = radius * Math.tan((angle * DEG) / 2); // from where the tracks meet to where the bend between them begins
  const [near, far] = [length / 2 - cut, second / 2 - cut];
  const across = through(length, second, angle, hand);
  const paths = [
    layPath(0, 1, [length]),
    across,
    layPath(0, 3, [near, [radius, turned(hand, angle)], far]),
    layPath(2, 1, [far, [radius, -turned(hand, angle)], near], across.bends[0].start),
  ];
  return piece(id, 'turnout', paths, { states: [[0, 1], [2, 3]], form: 'slip', length, radius, angle, hand, ...rest });
}

/** Two parallel tracks and a way from either to the other, which cross in the middle. All four points are thrown together. */
export function scissors(id: string, length: number, rest: Rest = {}): PieceDef {
  // two arcs, one after the other, that take a line over to the next track in just this length
  const angle = (2 * Math.atan(SPACING / length)) / DEG;
  const radius = length / 2 / Math.sin(angle * DEG);
  const beside = pose(0, -SPACING);
  const paths = [
    layPath(0, 1, [length]),
    layPath(2, 3, [length], beside),
    layPath(0, 3, [[radius, -angle], [radius, angle]]),
    layPath(2, 1, [[radius, angle], [radius, -angle]], beside),
  ];
  return piece(id, 'turnout', paths, { states: [[0, 1], [2, 3]], form: 'scissors', length, radius: Math.round(radius), angle: Math.round(angle), ...rest });
}
