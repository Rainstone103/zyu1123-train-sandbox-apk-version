import { create } from 'zustand';

/** Which kinds of movable scenery are being handled right now. */
export interface LivingFlags {
  vehicle: boolean;
  boat: boolean;
  person: boolean;
}

export const LIVING_ALL: LivingFlags = { vehicle: true, boat: true, person: true };
export const LIVING_NONE: LivingFlags = { vehicle: false, boat: false, person: false };
export const LIVING_LEVELS: readonly LivingFlags[] = [
  LIVING_ALL,
  { vehicle: true, boat: true, person: false }, // people sleep first
  { vehicle: true, boat: false, person: false }, // then boats
  LIVING_NONE, // and the cars last
];

/** The living city layer is handling exactly these kinds of scenery. */
export const useLivingState = create<{ shown: LivingFlags; moving: LivingFlags }>(() => ({ shown: LIVING_NONE, moving: LIVING_NONE }));

