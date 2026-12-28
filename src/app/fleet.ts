import { type Nose, leastOf } from '../core/bend';
import type { Other } from '../core/berth';
import type { Topology } from '../core/layout';
import { PIECES, tightestOf } from '../core/pieces';
import { type Hold, holdOf } from '../core/traffic';
import { type Switches, type Temper, type TrainState, consistLength, trackFor } from '../core/train';
import { PACE, type TrainType, type Unit, kmhToModelSpeed, liveryOf, resizedLoad, streamlined, trainType, wagonOf } from '../data/trains';

export interface TrainSpec {
  type: string;
  livery: string;
  /** How many vehicles it has, with its engine. */
  cars: number;
  /** The wagons of a goods train by the names of their models, front first. */
  load?: readonly string[];
}

/** A train on the table, as far as it changes only when somebody does something about it. */
export interface Train {
  /** Its number, from 1 on, which it keeps for as long as it is on the table. */
  id: number;
  spec: TrainSpec;
  /** Dial position, 0 to 1. */
  throttle: number;
  direction: 1 | -1;
}

/** The rest of it, which changes every frame: where it is, how fast it goes and how fast that changes. */
export interface Moving {
  at: TrainState;
  v: number;
  a: number;
  /** How much of the track ahead of it a moving train keeps for itself to stop on. Negative if it runs backwards, and it lies behind it. */
  claim: number;
  /** The signals ahead of it that have let it past already. */
  cleared: readonly string[];
  permit: Permit | null;
  /** The number of a train that it lets go first, because that one has been waiting. */
  after: number | null;
}

/** Leave to go past a red signal, slowly and with an eye to the train ahead, and for how many millimetres that is. */
export interface Permit {
  signal: string;
  left: number;
}

/** The numbers go up to this. There is not track enough on the table for more. */
export const MOST_TRAINS = 6;

/**
 * The moving part of the trains on the table, by number. It is kept out of
 * the store, or everything that listens to that would be told of every frame;
 * there is always one here for every train that the store has.
 */
export const sim = new Map<number, Moving>();

export const standing = (at: TrainState): Moving => ({ at, v: 0, a: 0, claim: 0, cleared: [], permit: null, after: null });

/** The highest speed of a type in millimetres a second, and how it gets there and back. */
export function powerOf({ family, maxSpeedKmh, scale }: TrainType): Temper & { top: number } {
  const top = kmhToModelSpeed(maxSpeedKmh, scale);
  const { start, stop, ease } = PACE[family];
  return { top, pull: top / start, brake: top / stop, ease };
}

export const unitsOf = ({ type, cars, load }: TrainSpec): Unit[] => trainType(type).units(cars, load);

export const trainLength = (spec: TrainSpec): number => consistLength(unitsOf(spec), trainType(spec.type).gap);

/** The radii of all the curves there are, up to that of the widest which some train needs, from tight to wide. */
const WIDEST = 280;
const RADII = [...new Set(PIECES.map((def) => Math.round(tightestOf(def))))].filter((r) => r <= WIDEST).sort((a, b) => a - b);

const least = new Map<string, number>();

/** The radius of the tightest curve that a train gets round. */
export function leastRadius(spec: TrainSpec): number {
  const key = `${spec.type}:${spec.cars}:${spec.load?.join() ?? ''}`;
  let radius = least.get(key);
  if (radius === undefined) {
    const type = trainType(spec.type);
    const noseOf = ({ model, turned }: Unit): Nose | undefined => (streamlined(type) && model === 'cab' ? (turned ? 'trail' : 'lead') : undefined);
    radius = leastOf(RADII, unitsOf(spec).map((unit) => ({ ...unit, gap: unit.gap ?? type.gap, nose: noseOf(unit) })));
    least.set(key, radius);
  }
  return radius;
}

/** The track as it is for a certain train: a curve too tight for it is like the end of the line. */
export const trackOf = (topo: Topology, spec: TrainSpec): Topology => trackFor(topo, leastRadius(spec));

/** What was asked for, or what comes nearest to it of what there is. */
export function normalSpec({ type: id, livery, cars, load }: TrainSpec): TrainSpec {
  const type = trainType(id);
  const { min, max, usual, step = 1 } = type.cars;
  const spec = { type: type.id, livery: liveryOf(type, livery).id, cars: cars >= min && cars <= max && (cars - min) % step === 0 ? cars : usual };
  if (!type.goods) return spec;
  const { goods } = type;
  // wagons that only a later version has are left out
  const known = load?.filter((model) => wagonOf(goods, model)).slice(0, max - goods.engine.length);
  return known ? withLoad(spec, known) : { ...spec, load: resizedLoad(goods, [], spec.cars - goods.engine.length) };
}

/** A goods train with these wagons in place of its own. */
export const withLoad = (spec: TrainSpec, load: readonly string[]): TrainSpec => ({ ...spec, cars: trainType(spec.type).goods!.engine.length + load.length, load });

/** The same train with another number of vehicles. */
export function resized(spec: TrainSpec, cars: number): TrainSpec {
  const { goods } = trainType(spec.type);
  return goods ? withLoad(spec, resizedLoad(goods, spec.load ?? [], cars - goods.engine.length)) : { ...spec, cars };
}

/** The same train in every length it can have, from its own down to the shortest. */
export function shorter(spec: TrainSpec): TrainSpec[] {
  const { min, step = 1 } = trainType(spec.type).cars;
  return Array.from({ length: Math.floor((spec.cars - min) / step) + 1 }, (_, i) => resized(spec, spec.cars - i * step));
}

/** The lowest number that no train has, or null if there are as many as there may be. */
export const freeNumber = (trains: Train[]): number | null =>
  Array.from({ length: MOST_TRAINS }, (_, i) => i + 1).find((id) => !trains.some((t) => t.id === id)) ?? null;

/** The track that a train keeps to itself. */
export const holdFor = (topo: Topology, switches: Switches, id: number, { at, claim }: Moving): Hold => holdOf(topo, switches, id, at, claim);

/** The trains on the table but one, for those who have to keep out of their way. */
export function othersThan(id: number | undefined, { topo, switches, trains }: { topo: Topology; switches: Switches; trains: Train[] }): Other[] {
  return trains.flatMap(({ id: other, direction }) => {
    const moving = other === id ? undefined : sim.get(other);
    return moving ? [{ at: moving.at, direction, hold: holdFor(topo, switches, other, moving) }] : [];
  });
}
