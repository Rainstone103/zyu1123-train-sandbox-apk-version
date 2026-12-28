import type { Made } from './maker';
import { KEYS, RATE, make } from './sounds';
import type { Samples } from './tape';

/**
 * Where the sounds are kept once they have been made. It is filled by a
 * worker while the page is still busy with itself, so that nothing jerks when
 * the first train sets off. One that is wanted before its turn is made at once.
 */
export class Shelf {
  private readonly there = new Map<string, AudioBuffer>();
  private filling: Promise<void> | null = null;

  private put(key: string, sides: readonly Samples[]): AudioBuffer {
    const buffer = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: RATE });
    sides.forEach((side, i) => buffer.copyToChannel(side, i));
    this.there.set(key, buffer);
    return buffer;
  }

  /** Have all of them made, and say when that is done. */
  fill(): Promise<void> {
    return (this.filling ??= new Promise((done) => {
      const maker = new Worker(new URL('./maker.ts', import.meta.url), { type: 'module' });
      maker.onmessage = ({ data: [key, sides] }: MessageEvent<Made>) => {
        if (!this.there.has(key)) this.put(key, sides);
        if (key === KEYS.at(-1)) done();
      };
    }));
  }

  take(key: string): AudioBuffer {
    return this.there.get(key) ?? this.put(key, make(key));
  }
}
