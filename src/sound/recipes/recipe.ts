import type { Mode, Tape } from '../tape';

/** How a sound that is over by itself is made: what to put on a tape of so many seconds. */
export interface Recipe {
  seconds: number;
  /** How many different ones there are of it, so that it does not come out the same every time. */
  takes?: number;
  make(tape: Tape, take: number): void;
}

/** The frequencies of a thing of a certain size: the same ones, `bigger` than 1 being lower, and none quite where it was before. */
export const sized = (tape: Tape, modes: readonly Mode[], bigger = 1, spread = 0.05): Mode[] =>
  modes.map(([hz, fall, loud]) => [tape.near(hz / bigger, spread), fall * Math.sqrt(bigger), tape.near(loud, 0.2)]);
