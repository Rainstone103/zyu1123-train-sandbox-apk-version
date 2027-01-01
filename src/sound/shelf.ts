import type { Kept as Item } from '../app/gauges';
import { RATE, make } from './sounds';
import type { Samples } from './tape';

/**
 * Where the sounds are kept once they have been made. There are far more of
 * them than any table needs, so only those are made that are foreseen, and one
 * that is wanted all the same is made before all others. The Heybox mini-program
 * runs with worker-src 'none', so the sounds are made on this thread one at a
 * time, between two pictures. What nobody has wanted for long is thrown away.
 */

/** Bytes that they may all take up together, and seconds after which one that nobody has wanted any more goes anyway. */
const ROOM = 28e6;
const LONG = 180;
/** Seconds between two looks round for that. */
const LOOK = 20;
/** Milliseconds after which the shelf stops making things nobody is waiting for. */
const REST = 5000;

interface Kept {
  sound: AudioBuffer;
  bytes: number;
  /** When it was last wanted, in seconds. */
  last: number;
}

type Told = (sound: AudioBuffer) => void;

export class Shelf {
  private readonly there = new Map<string, Kept>();
  /** Those that somebody waits for, and what to do when they have come. */
  private readonly wanted = new Map<string, Told[]>();
  /** Those that are going to be needed, the most important ones first. */
  private foreseen: readonly string[] = [];
  private making = false;
  private resting: ReturnType<typeof setTimeout> | undefined;
  private looked = 0;

  /** `clock` tells the time in seconds. */
  constructor(private readonly clock = (): number => performance.now() / 1000) {}

  /** A sound, or null if it has to be made first. Then somebody is told as soon as it is there. */
  take(key: string, told?: Told): AudioBuffer | null {
    const kept = this.there.get(key);
    if (kept) {
      kept.last = this.clock();
      return kept.sound;
    }
    const waiting = this.wanted.get(key);
    if (waiting) {
      if (told) waiting.push(told);
    } else {
      this.wanted.set(key, told ? [told] : []);
      this.ask();
    }
    return null;
  }

  /** Say which ones are going to be needed from now on. They stay, and what there is not of them is made, in this order. */
  foresee(keys: readonly string[]): void {
    this.foreseen = keys;
    this.ask();
    this.clearOut();
  }

  /** From time to time: throw away what nobody needs. */
  look(): void {
    if (this.clock() - this.looked > LOOK) this.clearOut();
  }

  /** Throw all of them away, as nobody listens any more. */
  clear(): void {
    this.foreseen = [];
    this.there.clear();
  }

  /** What there is, and whether anybody is going to need it. */
  get contents(): Item[] {
    return [...this.there].map(([key, { bytes }]) => ({ bytes, idle: !this.foreseen.includes(key) }));
  }

  /** Bytes that all of them take up. */
  get bytes(): number {
    return [...this.there.values()].reduce((sum, { bytes }) => sum + bytes, 0);
  }

  private clearOut(): void {
    const now = (this.looked = this.clock());
    const needed = new Set(this.foreseen);
    let sum = this.bytes;
    const spare = [...this.there].filter(([key]) => !needed.has(key)).sort(([, a], [, b]) => a.last - b.last);
    for (const [key, { bytes, last }] of spare) {
      if (now - last < LONG && sum <= ROOM) return;
      this.there.delete(key);
      sum -= bytes;
    }
  }

  /** What is still to be made, those first that somebody waits for. */
  private get missing(): string[] {
    return [...new Set([...this.wanted.keys(), ...this.foreseen])].filter((key) => !this.there.has(key));
  }

  private ask(): void {
    if (!this.missing.length) return;
    clearTimeout(this.resting);
    this.makeHere();
  }

  /** Make the sounds one at a time on this thread, between two pictures. */
  private makeHere(): void {
    if (this.making) return;
    const [key] = this.missing;
    if (key === undefined) {
      this.resting = setTimeout(() => {
        this.making = false;
      }, REST);
      return;
    }
    this.making = true;
    setTimeout(() => {
      if (!this.there.has(key)) this.put(key, make(key));
      this.making = false;
      this.makeHere();
    }, 0);
  }

  private put(key: string, sides: readonly Samples[]): void {
    if (this.there.has(key)) return;
    const sound = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: RATE });
    sides.forEach((side, i) => sound.copyToChannel(side, i));
    this.there.set(key, { sound, bytes: 4 * sound.length * sides.length, last: this.clock() });
    const waiting = this.wanted.get(key);
    this.wanted.delete(key);
    for (const told of waiting ?? []) told(sound);
  }
}
