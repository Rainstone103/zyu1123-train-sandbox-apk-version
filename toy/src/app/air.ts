import { create } from 'zustand';
import { type Air, HOURS, type Hour, SEASONS, WEATHERS } from '../core/air';
import { jot, recall } from './memo';

const pick = <T,>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

/** A random title scene's season, hour and weather. */
export const randomAir = (): Air => ({ season: pick(SEASONS), hour: pick(HOURS), weather: pick(WEATHERS) });

/** Random again, with an hour and a weather different from `not`; two title scenes should not look alike. */
export function differentAir(not: Air): Air {
  let air = randomAir();
  for (let tries = 0; tries < 50 && (air.hour === not.hour || air.weather === not.weather); tries++) air = randomAir();
  return air;
}

/** The season, the hour and the weather that somebody has chosen, which are kept for the next time. */

const KEY = 'train-sandbox:air';

interface Chosen extends Air {
  /** The day goes by by itself. */
  flows: boolean;
  set(changes: Partial<Air & { flows: boolean }>): void;
  /** The next hour of the day. */
  goOn(): void;
}

const known = <T extends string>(list: readonly T[], one: unknown, or: T): T => (list.includes(one as T) ? (one as T) : or);

function before(): Air & { flows: boolean } {
  let kept: Partial<Record<string, unknown>> = {};
  try {
    kept = JSON.parse(recall(KEY) ?? '{}') ?? {};
  } catch {
    // whatever it says there, nobody can read it
  }
  return { season: known(SEASONS, kept.season, 'summer'), hour: known(HOURS, kept.hour, 'day'), weather: known(WEATHERS, kept.weather, 'fair'), flows: kept.flows === true };
}

export const useAir = create<Chosen>()((set, get) => ({
  ...before(),
  set: (changes) => {
    set(changes);
    const { season, hour, weather, flows } = get();
    jot(KEY, JSON.stringify({ season, hour, weather, flows }));
  },
  goOn: () => {
    const next: Hour = HOURS[(HOURS.indexOf(get().hour) + 1) % HOURS.length];
    get().set({ hour: next });
  },
}));
