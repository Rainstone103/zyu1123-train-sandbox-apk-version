import type { Manner } from '../../core/motion';
import type { Goods } from './goods';

/**
 * What is known about a kind of train. Sizes are model millimetres: N gauge is
 * 1:150 in Japan, except for the Shinkansen, whose standard-gauge track makes
 * it 1:160, as it does all of China's trains.
 */

export const kmhToModelSpeed = (kmh: number, scale: number): number => ((kmh / 3.6) * 1000) / scale;
export const modelSpeedToKmh = (mmPerSecond: number, scale: number): number => (mmPerSecond * scale * 3.6) / 1000;

export interface Livery {
  id: string;
  /** What the choice is called: a line, a service, a paint scheme. */
  name: string;
  /** The colour that stands for it. */
  body: string;
  /** What the destination blind shows, where there is one. */
  blind?: string;
  /** The train number in the small window beside it. */
  run?: string;
  /** Car number painted on the sides, shared by the whole set. */
  number?: number;
}

/** One vehicle of a train. */
export interface Unit {
  /** Which of the type's models it is. */
  model: string;
  length: number;
  width: number;
  /** Distance from the end that leads to the bogie pivot there, and from the other end to the other pivot. */
  insets: readonly [lead: number, trail: number];
  /** Other wheels that find their own way along the track, as distances from the front end. */
  trucks?: number[];
  /** Gap to the vehicle behind it, where that is not the usual one of the type. */
  gap?: number;
  /** Faces backwards: the rear driving car is the front one turned round. */
  turned?: boolean;
}

/** The countries whose trains there are, and the groups that the train shed sorts them into: it shows one at a time. */
export const RAILWAYS = {
  日本: ['新干线', '特急', '通勤近郊', '柴油车', '机车牵引'],
  中国: ['动车组', '电力机车', '内燃机车', '蒸汽机车', '地铁'],
} as const;
export type Country = keyof typeof RAILWAYS;
export type Family = (typeof RAILWAYS)[Country][number];
export const COUNTRIES = Object.keys(RAILWAYS) as Country[];

/** Seconds from rest to top speed, from top speed to rest, and for either force to build up. */
export interface Pace {
  start: number;
  stop: number;
  ease: number;
}

/**
 * Far brisker than real trains, which take minutes: this is how models with
 * flywheels respond to their power pack. What is heavy still feels heavy.
 */
const BULLET_PACE: Pace = { start: 6, stop: 3.6, ease: 0.8 };
const CITY_PACE: Pace = { start: 3.6, stop: 2.4, ease: 0.5 };
const HAULED_PACE: Pace = { start: 7, stop: 3.6, ease: 1 };
export const PACE: Record<Family, Pace> = {
  新干线: BULLET_PACE,
  特急: { start: 4.6, stop: 2.8, ease: 0.6 },
  通勤近郊: CITY_PACE,
  柴油车: { start: 5.4, stop: 2.8, ease: 0.8 },
  机车牵引: HAULED_PACE,
  动车组: BULLET_PACE,
  电力机车: HAULED_PACE,
  内燃机车: HAULED_PACE,
  蒸汽机车: HAULED_PACE,
  地铁: CITY_PACE,
};

/** How they ride. More than real trains do, or nobody would see it at this size. */
const BULLET_MANNER: Manner = { sway: 0.3, lean: 0.8, nod: 0.12, slack: 0 };
const CITY_MANNER: Manner = { sway: 0.8, lean: 1.6, nod: 0.35, slack: 0 };
const HAULED_MANNER: Manner = { sway: 0.8, lean: 1.4, nod: 0.12, slack: 0.9 };
export const MANNER: Record<Family, Manner> = {
  新干线: BULLET_MANNER,
  特急: { sway: 0.6, lean: 1.5, nod: 0.25, slack: 0 },
  通勤近郊: CITY_MANNER,
  柴油车: { sway: 0.95, lean: 1.8, nod: 0.35, slack: 0 },
  机车牵引: HAULED_MANNER,
  动车组: BULLET_MANNER,
  电力机车: HAULED_MANNER,
  内燃机车: HAULED_MANNER,
  蒸汽机车: HAULED_MANNER,
  地铁: CITY_MANNER,
};

/** How a type rides: one that tips into curves by itself does so a little further than the real one, for the same reason. */
export const mannerOf = ({ family, tilt }: TrainType): Manner =>
  tilt ? { ...MANNER[family], lean: -1.4 * tilt } : MANNER[family];

export interface TrainType {
  id: string;
  name: string;
  family: Family;
  /** Year it entered service. */
  since: number;
  maxSpeedKmh: number;
  scale: 150 | 160;
  /** A sentence or two for the card in the train shed. */
  about: string;
  /** Gap between coupled vehicles. */
  gap: number;
  /** Degrees that the bodies tip into a curve by themselves, on trains built to do so. */
  tilt?: number;
  /** How many vehicles a train may have; `usual` is what it starts with, and `step` how many of them cannot be parted. */
  cars: { min: number; max: number; usual: number; step?: number };
  liveries: Livery[];
  /** Of a train whose wagons can be chosen: what there is to choose from. */
  goods?: Goods;
  /** The vehicles of a train of `count`, front first. Behind an engine with goods wagons they are those of a load, if one is given. */
  units(count: number, load?: readonly string[]): Unit[];
}

/** Whose trains a group has. */
export const countryOf = (family: Family): Country => COUNTRIES.find((c) => (RAILWAYS[c] as readonly Family[]).includes(family))!;

/** Whether it is one of the fast ones, whose driving cars taper to a long nose. */
export const streamlined = ({ family }: TrainType): boolean => family === '新干线' || family === '动车组';

/** The same vehicle with its other end in front. */
export const turnRound = (unit: Unit): Unit => ({ ...unit, insets: [unit.insets[1], unit.insets[0]], turned: true });

/** Driving cars at both ends, and the middle cars given by `middles`, repeated as needed. */
export function multipleUnit(cab: Unit, middle: Omit<Unit, 'model'>, middles: string[]) {
  return (count: number): Unit[] => [
    cab,
    ...Array.from({ length: count - 2 }, (_, i) => ({ ...middle, model: middles[i % middles.length] })),
    turnRound(cab),
  ];
}

/** Driving cars at both ends and between them, front first, the cars that the real train of `count` would have there. `last` is the rear one, if it is not like the first. */
export const formed = (cab: Unit, between: Record<number, Unit[]>, last = cab) => (count: number): Unit[] => [cab, ...(between[count] ?? []), turnRound(last)];
