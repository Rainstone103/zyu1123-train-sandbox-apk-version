import { AIR_SOUNDS } from './air';
import { DESK_SOUNDS } from './desk';
import { NATURE_SOUNDS } from './nature';
import { RAIL_SOUNDS } from './rails';
import type { Recipe } from './recipe';
import { TABLE_SOUNDS } from './table';
import { WORK_SOUNDS } from './works';

export { LOOPS, type LoopName } from './loops';
export type { Recipe } from './recipe';

const ALL = { ...TABLE_SOUNDS, ...DESK_SOUNDS, ...RAIL_SOUNDS, ...AIR_SOUNDS, ...WORK_SOUNDS, ...NATURE_SOUNDS };

export type SoundName = keyof typeof ALL;
/** Every sound that is over by itself, and how it is made. */
export const RECIPES: Record<SoundName, Recipe> = ALL;
