/**
 * What the sounds are made with. Every one of them is worked out from noise
 * and tones when it is first wanted: there are no recordings in the app.
 * Nothing in this file needs a browser.
 */

export type Samples = Float32Array<ArrayBuffer>;
/** Numbers from 0 to 1, the same ones in every run. */
export type Dice = () => number;

export function dice(seed: number): Dice {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of the frequencies at which a thing rings when it is struck, the seconds in which that dies away to a third, and how loud it is. */
export type Mode = readonly [hz: number, fall: number, loud: number];

/** How something swells and dies away again, in seconds. `fall` is how long it takes to get down to a third. */
interface Swell {
  rise?: number;
  hold?: number;
  fall: number;
}

/** After so many times its fall a sound is no longer heard. */
const GONE = 7;

const lengthOf = ({ rise = 0, hold = 0, fall }: Swell): number => rise + hold + GONE * fall;

function swellAt(t: number, { rise = 0, hold = 0, fall }: Swell): number {
  if (t < rise) return 0.5 - 0.5 * Math.cos((Math.PI * t) / rise);
  const over = t - rise - hold;
  return over > 0 ? Math.exp(-over / fall) : 1;
}

type Kind = 'low' | 'high' | 'band';

/** The five numbers of a second-order filter. */
function filter(kind: Kind, hz: number, q: number, rate: number): readonly [b0: number, b1: number, b2: number, a1: number, a2: number] {
  const w = 2 * Math.PI * Math.min(hz / rate, 0.49);
  const [c, alpha] = [Math.cos(w), Math.sin(w) / (2 * q)];
  const a0 = 1 + alpha;
  const [b0, b1, b2] = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [alpha, 0, -alpha];
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - alpha) / a0];
}

/** Run samples through a filter, where they are. Those that go round for ever are run through twice, so that their end fits their beginning. */
function pass(x: Samples, [b0, b1, b2, a1, a2]: ReturnType<typeof filter>, endless: boolean): Samples {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let round = endless ? 0 : 1; round < 2; round++) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = y;
      if (round) x[i] = y;
    }
  }
  return x;
}

/** How loud samples are: the root of their mean square. */
export function loudness(x: Samples): number {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / x.length);
}

export function peakOf(x: Samples): number {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  return peak;
}

/** A length of sound to put things on, one over the other. An endless one goes round: what does not fit at its end goes on at its beginning. */
export class Tape {
  readonly x: Samples;

  constructor(
    readonly rate: number,
    readonly seconds: number,
    readonly roll: Dice,
    readonly endless = false,
  ) {
    this.x = new Float32Array(Math.max(1, Math.round(seconds * rate)));
  }

  /** Something between two numbers, or near one: `spread` is how far off it may be, as a part of it. */
  between = (a: number, b: number): number => a + (b - a) * this.roll();
  near = (value: number, spread: number): number => value * (1 + spread * (2 * this.roll() - 1));

  private put(at: number, samples: Samples, gain: number): void {
    const { x, endless } = this;
    let i = Math.round(at * this.rate);
    for (const v of samples) {
      if (endless) x[((i % x.length) + x.length) % x.length] += v * gain;
      else if (i >= 0 && i < x.length) x[i] += v * gain;
      i++;
    }
  }

  /** Strike something `at` so many seconds: it rings at its own frequencies. */
  ring(at: number, modes: readonly Mode[], gain = 1): this {
    for (const [hz, fall, loud] of modes) {
      if (hz > this.rate * 0.45) continue;
      const out = new Float32Array(Math.ceil(GONE * fall * this.rate));
      const w = (2 * Math.PI * hz) / this.rate;
      const r = Math.exp(-1 / (fall * this.rate));
      const [a1, a2] = [2 * r * Math.cos(w), r * r];
      if (out.length > 1) out[1] = r * Math.sin(w);
      for (let i = 2; i < out.length; i++) out[i] = a1 * out[i - 1] - a2 * out[i - 2];
      this.put(at, out, loud * gain);
    }
    return this;
  }

  /** Noise between two frequencies that swells and dies away. `gain` is how loud it is at its loudest. */
  burst(at: number, [low, high]: readonly [number, number], swell: Swell, gain = 1): this {
    const out = this.hiss(Math.ceil(lengthOf(swell) * this.rate), low, high, false);
    for (let i = 0; i < out.length; i++) out[i] *= swellAt(i / this.rate, swell);
    this.put(at, out, gain);
    return this;
  }

  /** Noise between two frequencies all along the tape. `sway` may make it louder and softer: it gets the seconds from the beginning. */
  wash([low, high]: readonly [number, number], gain = 1, sway?: (t: number) => number): this {
    const out = this.hiss(this.x.length, low, high, this.endless);
    for (let i = 0; i < out.length; i++) this.x[i] += out[i] * gain * (sway?.(i / this.rate) ?? 1);
    return this;
  }

  private hiss(count: number, low: number, high: number, endless: boolean): Samples {
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) out[i] = 2 * this.roll() - 1;
    if (low > 0) pass(out, filter('high', low, 0.707, this.rate), endless);
    if (high < this.rate * 0.45) pass(out, filter('low', high, 0.707, this.rate), endless);
    // however narrow the band is, it is as loud as any other
    const level = loudness(out) || 1;
    for (let i = 0; i < count; i++) out[i] /= level;
    return out;
  }

  /**
   * A tone with its overtones, `loud` being how loud each of them is, the
   * lowest first. Its pitch may change: `hz` gets the seconds since it began.
   */
  tone(at: number, hz: number | ((t: number) => number), swell: Swell, loud: readonly number[] = [1], gain = 1): this {
    const out = new Float32Array(Math.ceil(lengthOf(swell) * this.rate));
    let turn = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / this.rate;
      const f = typeof hz === 'number' ? hz : hz(t);
      let v = 0;
      for (let k = 0; k < loud.length && f * (k + 1) < this.rate * 0.45; k++) if (loud[k]) v += loud[k] * Math.sin(2 * Math.PI * turn * (k + 1));
      turn = (turn + f / this.rate) % 1;
      out[i] = v * swellAt(t, swell);
    }
    this.put(at, out, gain);
    return this;
  }

  /** Lay what is on another tape over this one. */
  add(other: Tape, at = 0, gain = 1): this {
    this.put(at, other.x, gain);
    return this;
  }

  /** Let only a part of it through. */
  only(kind: Kind, hz: number, q = 0.707): this {
    pass(this.x, filter(kind, hz, q, this.rate), this.endless);
    return this;
  }

  /** Strengthen one region of it: what a box, a pipe or a hall does to the sound inside it. */
  colour(hz: number, q: number, gain: number): this {
    const part = pass(this.x.slice(), filter('band', hz, q, this.rate), this.endless);
    for (let i = 0; i < part.length; i++) this.x[i] += part[i] * gain;
    return this;
  }

  /** Press the loudest parts down, as anything does that is driven too hard. */
  squash(drive: number): this {
    const top = Math.tanh(drive);
    for (let i = 0; i < this.x.length; i++) this.x[i] = Math.tanh(this.x[i] * drive) / top;
    return this;
  }

  /** The finished sound, its highest peak at `peak`. One that has an end stops without a click. */
  done(peak = 1): Samples {
    const { x } = this;
    let mean = 0;
    for (const v of x) mean += v;
    mean /= x.length;
    const scale = peak / (peakOf(x) || 1);
    const edge = this.endless ? 0 : Math.min(Math.round(0.004 * this.rate), x.length >> 1);
    for (let i = 0; i < x.length; i++) {
      const end = x.length - 1 - i;
      x[i] = (x[i] - (this.endless ? mean : 0)) * scale * (end < edge ? end / edge : 1);
    }
    return x;
  }
}
