import type { Pose } from '../../core/math';

/** The pins on the table, which are part of the page and not of the picture, and the spot that each of them stands on, for whoever keeps them there. */
export const pins = new Map<HTMLElement, Pose>();
