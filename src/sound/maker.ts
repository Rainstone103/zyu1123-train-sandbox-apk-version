import { KEYS, make } from './sounds';
import type { Samples } from './tape';

/** One of the sounds, as it is handed over. */
export type Made = readonly [key: string, sides: Samples[]];

/** This runs beside the page, which never stands still for it: it makes one sound after the other, and hands each over as soon as it is done. */
for (const key of KEYS) {
  const sides = make(key);
  postMessage([key, sides] satisfies Made, { transfer: sides.map(({ buffer }) => buffer) });
}
close();
