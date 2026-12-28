import { CHINA } from './china';
import { CHINESE_DRIVES } from './china/drives';
import type { Drive } from './drives';
import { JAPAN } from './japan';
import { JAPANESE_DRIVES } from './japan/drives';
import type { Livery, TrainType } from './kinds';

export type * from './drives';
export * from './goods';
export * from './kinds';

/** What there is to run. */
export const TRAINS: TrainType[] = [...JAPAN, ...CHINA];

const BY_ID = new Map(TRAINS.map((t) => [t.id, t]));

/** What a new table starts with, and what stands in for a type that no longer exists. */
const FIRST = BY_ID.get('103')!;

/** The type with this id, or the usual one if there is none. */
export const trainType = (id: string): TrainType => BY_ID.get(id) ?? FIRST;

export const liveryOf = (type: TrainType, id: string): Livery =>
  type.liveries.find((l) => l.id === id) ?? type.liveries[0];

const DRIVES: Record<string, Drive> = { ...JAPANESE_DRIVES, ...CHINESE_DRIVES };

/** What makes a type go, and what it warns with. */
export const driveOf = (type: TrainType): Drive => DRIVES[type.id];
