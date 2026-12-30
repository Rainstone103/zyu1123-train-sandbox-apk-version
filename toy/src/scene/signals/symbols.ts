import { clamp } from '../../core/math';

/** The symbols of the signals, which are part of the page and not of the picture. By the ids of the signals, for whoever keeps them where these are. */
export const symbols = new Map<string, SVGElement>();

/** From where a pixel covers so many millimetres to where it covers so many less, the symbols fade: there the lamps themselves can be made out. */
const [FADING, GONE] = [0.5, 0.34];

/** How much is left of a symbol where a pixel covers so many millimetres. */
export const strengthOf = (grain: number): number => clamp((grain - GONE) / (FADING - GONE), 0, 1);

/** Is a signal so far off that its symbol is to be seen? */
export const isFar = (grain: number): boolean => grain > GONE;
