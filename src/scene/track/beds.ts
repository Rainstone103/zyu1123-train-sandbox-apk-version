import type * as THREE from 'three';
import { type PathDef, pathPoseAt } from '../../core/path';
import { BUFFER_DEPTH, type PieceDef, SPACING, isSteel } from '../../core/pieces';
import { type Assembly, rod, box as solid } from '../drawing/build';
import { TRACK } from '../drawing/look';
import { CONCRETE, DECK, GRAVEL, GREY_GRAVEL, GROOVE, LAWN, PALE, PAVING, SETTS, WOOD } from './coats';
import { isSquare, sleeperSolid, sleepersOf } from './sleepers';
import { type Profile, bank, between, box, moveTo, sweep } from './sweep';

/** What the rails lie on: ballast, slabs of concrete, the floor of a bridge, or the surface of a street. */

const { bedBottom, bedTop, bedHeight, sleeperPitch, sleeperTop, gauge, railWidth, railTop } = TRACK;

const BALLAST = bank(bedBottom / 2, bedTop / 2, 0, bedHeight);
/** On a bridge of steel the sleepers lie on girders, and stand clear of the floor below. */
const FLOOR_TOP = 1.9;
const FLOOR = box(TRACK.sleeperLength / 2, 0.4, FLOOR_TOP);

/** A path cut into so many stretches of the same length, about as long as `length`. */
function stretches({ len }: PathDef, length: number): [from: number, to: number][] {
  const count = Math.max(1, Math.round(len / length));
  return Array.from({ length: count }, (_, i) => [(i * len) / count, ((i + 1) * len) / count]);
}

/** The bed under each path of a piece, cut out where another one has it already. */
function strips(def: PieceDef, profile: Profile): THREE.BufferGeometry[] {
  return def.paths.flatMap((path, i) => {
    if (def.kind === 'stop') return [sweep(path, profile, 0, path.len + BUFFER_DEPTH)];
    if (!isSquare(def) || !i) return [sweep(path, profile)];
    const mid = path.len / 2;
    return [sweep(path, profile, 0, mid - bedTop / 2), sweep(path, profile, mid + bedTop / 2)];
  });
}

/** Sleepers, on ballast or on the floor of a bridge. */
function sleepered(kit: Assembly, def: PieceDef): THREE.BufferGeometry[] {
  const younger = def.bed === 'pc';
  // a bridge between two plates carries its ballast along
  const open = isSteel(def) && !younger;
  const bed = strips(def, open ? FLOOR : BALLAST);
  if (def.form === 'scissors') {
    const { len } = def.paths[0];
    bed.push(sweep(def.paths[0], bank(SPACING / 2 - 7, SPACING / 2 - 7, 0, bedHeight, -SPACING / 2), len * 0.16, len * 0.84));
  }
  const sleepers = sleepersOf(def).map((sleeper) => sleeperSolid(sleeper, open ? FLOOR_TOP : bedHeight));
  kit.add(open ? DECK : younger ? GREY_GRAVEL : GRAVEL, ...bed).add(younger ? PALE : WOOD, ...sleepers);
  return bed;
}

/** From the middle of the track to that of either rail. */
const CENTRE = gauge / 2 + railWidth / 2;
/** Slabs are about as long as this, with a stud of concrete between them to keep them from wandering. */
const SLAB = 35;
const [BASE_TOP, STUD] = [2, 1.5];

/** Track without sleepers or ballast, as the fast lines have it: the rails are held by slabs on a bed of concrete. */
function slabs(kit: Assembly, path: PathDef): THREE.BufferGeometry[] {
  const base = sweep(path, bank(bedBottom / 2, bedBottom / 2 - 0.6, 0, BASE_TOP));
  const joints = stretches(path, SLAB);
  kit.add(CONCRETE, base, ...joints.slice(1).map(([s]) => {
    const { x, y } = pathPoseAt(path, s);
    return rod(STUD, sleeperTop - BASE_TOP, 'y', x, (sleeperTop + BASE_TOP) / 2, -y, 14);
  }));
  kit.add(PAVING, ...joints.map(([from, to]) => sweep(path, box(7.3, BASE_TOP, sleeperTop - 0.25), from + (from ? 0.4 : 0), to - (to < path.len ? 0.4 : 0))));
  const pads = stretches(path, sleeperPitch).flatMap(([from, to]) => {
    const at = pathPoseAt(path, (from + to) / 2);
    return [1, -1].map((side) => moveTo(solid(1.3, 0.5, 2.7, 0, sleeperTop - 0.05, -side * CENTRE), at));
  });
  kit.add(DECK, ...pads);
  return [base];
}

/**
 * Both tracks of a fast line on one deck, with a way for cables along either
 * edge. The walls of the deck are put there by what carries it, and in a tunnel
 * there are those of the bore instead.
 */
function onDeck(kit: Assembly, def: PieceDef, half: number): THREE.BufferGeometry[] {
  const [near] = def.paths;
  const middle = -SPACING / 2;
  const inside = half - 1.3; // of the walls
  const ledges = [1, -1].map((side) => {
    const [a, b] = [side * (SPACING / 2 + 11.6), side * (SPACING / 2 + inside)];
    return sweep(near, between(middle + Math.min(a, b), middle + Math.max(a, b), 0, 2.6));
  });
  if (def.frame !== 'tunnel') kit.add(CONCRETE, ...ledges);
  if (def.bed === 'slab') {
    const floor = sweep(near, box(SPACING / 2 + 11.6, 0, 0.9, middle));
    kit.add(CONCRETE, floor);
    return [floor, ...def.paths.flatMap((path) => slabs(kit, path))];
  }
  const ballast = sweep(near, bank(SPACING / 2 + 11.6, SPACING / 2 + 9, 0, bedHeight, middle));
  kit.add(GREY_GRAVEL, ballast).add(PALE, ...sleepersOf(def).map((sleeper) => sleeperSolid(sleeper)));
  return [ballast];
}

/** The top of a street is level with the rails, or as good as. */
const STREET_TOP = railTop - 0.35;
/** Between the rail and the paving there is room for the flange of a wheel. */
const GROOVED = gauge / 2 - 1.3;
const RAILED = gauge / 2 + railWidth;

const SURFACE = { paved: PAVING, setts: SETTS, lawn: LAWN };

/** Track in a street: plates to either side of the rails and between them, with grooves for the wheels. */
function street(kit: Assembly, def: PieceDef, bed: keyof typeof SURFACE, half: number): THREE.BufferGeometry[] {
  const [path, across] = def.paths;
  const under = sweep(path, box(half - 0.4, 0, STREET_TOP - 1.4), 0.1, path.len - 0.1);
  kit.add(GROOVE, under);
  const lanes: [number, number][] = [[-half, -RAILED], [-GROOVED, GROOVED], [RAILED, half]];
  if (across) {
    // two lines that cross: what is left between the rails of both
    const mid = path.len / 2;
    kit.add(SURFACE[bed], ...lanes.flatMap(([a, b]) => lanes.map(([from, to]) => sweep(path, between(a, b, 0, STREET_TOP), mid + from, mid + to))));
    return [under];
  }
  const plates = bed === 'paved' ? stretches(path, SLAB) : [[0, path.len]];
  const kerb = bed === 'lawn' ? 1.4 : 0;
  kit.add(
    SURFACE[bed],
    ...plates.flatMap(([from, to]) =>
      lanes.map(([a, b]) => sweep(path, between(a + (a === -half ? kerb : 0), b - (b === half ? kerb : 0), 0, STREET_TOP), from + (from ? 0.22 : 0), to - (to < path.len ? 0.22 : 0))),
    ),
  );
  if (kerb) kit.add(CONCRETE, ...[1, -1].map((side) => sweep(path, box(kerb / 2, 0, STREET_TOP + 0.3, side * (half - kerb / 2)))));
  return [under];
}

/** Puts under the rails of a piece whatever they lie on, and returns the solids that give it its outline. */
export function bed(kit: Assembly, def: PieceDef): THREE.BufferGeometry[] {
  const { bed: sort, half = 0, frame, kind } = def;
  if (sort === 'paved' || sort === 'setts' || sort === 'lawn') return street(kit, def, sort, half);
  if (frame === 'trough') return []; // its girders are the bed
  if (kind === 'double' && !isSteel(def)) return onDeck(kit, def, half);
  if (sort === 'slab') return def.paths.flatMap((path) => slabs(kit, path));
  return sleepered(kit, def);
}
