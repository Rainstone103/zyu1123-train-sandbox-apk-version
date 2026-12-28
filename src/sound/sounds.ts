import { LOOPS, RECIPES, type SoundName } from './recipes';
import { type Samples, Tape, dice, loudness } from './tape';

/** All the sounds there are, worked out from their recipes. Nothing here needs a browser. */

/** Samples a second of everything that is made here. */
export const RATE = 48000;

/** How many different ones there are of a sound that is over by itself, and the key of one of them. */
export const takesOf = (name: SoundName): number => RECIPES[name].takes ?? 1;
export const takeOf = (name: SoundName, take: number): string => `${name}:${take}`;
/** The key of what comes back from the walls of a tunnel. */
export const HALL = 'hall';

/** An empty tape. What is made by chance on it is the same in every run. */
const tapeFor = (key: string, seconds: number, endless = false): Tape =>
  new Tape(RATE, seconds, dice([...key].reduce((sum, c) => sum * 31 + c.charCodeAt(0), 7)), endless);

/** Something endless is as loud as 1, whatever its peaks are. */
function evenly(x: Samples): Samples {
  const level = loudness(x);
  return x.map((v) => v / level);
}

/** What a hard hall answers to a clap: noise that dies away, the high part of it first. */
function wall(side: string): Samples {
  const fall = 0.3;
  const tape = tapeFor(HALL + side, 1.3);
  tape.burst(0.004, [90, 900], { rise: 0.004, fall }, 1).burst(0.004, [900, 5200], { rise: 0.002, fall: 0.45 * fall }, 0.8);
  return tape.done(0.5);
}

/** How every one of them is made, by its key: one list of samples for each ear, or one for both. Those that everything waits for come first. */
const MAKING = new Map<string, () => Samples[]>([
  ...Object.entries(LOOPS).map(([key, { seconds, make }]) => {
    const made = (): Samples[] => {
      const tape = tapeFor(key, seconds, true);
      make(tape);
      return [evenly(tape.done())];
    };
    return [key, made] as const;
  }),
  [HALL, () => ['left', 'right'].map(wall)],
  ...(Object.keys(RECIPES) as SoundName[]).flatMap((name) =>
    Array.from({ length: takesOf(name) }, (_, take) => {
      const key = takeOf(name, take);
      const { seconds, make } = RECIPES[name];
      const made = (): Samples[] => {
        const tape = tapeFor(key, seconds);
        make(tape, take);
        return [tape.done()];
      };
      return [key, made] as const;
    }),
  ),
]);

export const KEYS: readonly string[] = [...MAKING.keys()];

export function make(key: string): Samples[] {
  const made = MAKING.get(key);
  if (!made) throw new Error(`No such sound: ${key}`);
  return made();
}
