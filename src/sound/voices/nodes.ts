import type { Heard } from '../hearing';
import { Knob, type Mixer, type Play, type Section } from '../mixer';
import type { LoopName, SoundName } from '../recipes';
import type { Doing } from './doing';

/** What the voices of the trains are put together from. */

/** One of the pure tones that a sound is made of. */
export interface Tone {
  hz: number;
  loud: number;
}

/** A noise that goes on: how loud it is, as the root of its mean square, and the pitch above which there is little left of it. */
export interface Noise {
  loud: number;
  bright: number;
}

/** A part of what is heard of a train. It is told again and again what the train does. */
export interface Part {
  step(doing: Doing, now: number): void;
  stop(): void;
}

/** The way that a sound takes from its place on the table to the listener. */
export class Way {
  /** What goes in here is heard from there. */
  readonly in: GainNode;
  private readonly last: StereoPannerNode;
  private readonly echo: GainNode;
  private readonly knobs: Record<'gain' | 'dull' | 'pan' | 'echo', Knob>;

  constructor(
    readonly mixer: Mixer,
    section: Section,
  ) {
    const { ctx } = mixer;
    this.in = ctx.createGain();
    this.in.gain.value = 0;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.Q.value = 0.5;
    this.last = ctx.createStereoPanner();
    this.echo = ctx.createGain();
    this.echo.gain.value = 0;
    this.in.connect(dull).connect(this.last).connect(mixer.bus(section));
    this.last.connect(this.echo).connect(mixer.tunnel);
    this.knobs = { gain: new Knob(this.in.gain, 0.05), dull: new Knob(dull.frequency, 0.05), pan: new Knob(this.last.pan, 0.05), echo: new Knob(this.echo.gain, 0.1) };
  }

  turn({ gain, dull, pan }: Heard, echo: number, now: number): void {
    this.knobs.gain.turn(gain, now);
    this.knobs.dull.turn(dull, now);
    this.knobs.pan.turn(pan, now);
    this.knobs.echo.turn(echo, now);
  }

  /** Play something there that is over by itself. */
  play(name: SoundName, how?: Omit<Play, 'heard' | 'echo'>): void {
    this.mixer.play(name, this.in, how);
  }

  close(): void {
    this.last.disconnect();
    this.echo.disconnect();
  }
}

/** A pitch may glide by this part of itself. Anything more is a jump to another one. */
const GLIDE = 0.06;

/** So many pure tones, all of which can be turned to another pitch and loudness at any time. */
export class Bank implements Pick<Part, 'stop'> {
  private readonly voices: { osc: OscillatorNode; hz: number; loud: Knob }[];

  /** `shake` may be something that never lets their pitch come to rest, in hundredths of a semitone. */
  constructor(ctx: BaseAudioContext, count: number, out: AudioNode, shake?: AudioNode) {
    this.voices = Array.from({ length: count }, () => {
      const osc = ctx.createOscillator();
      shake?.connect(osc.detune);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain).connect(out);
      osc.start();
      return { osc, hz: 0, loud: new Knob(gain.gain, 0.025) };
    });
  }

  play(tones: readonly Tone[], now: number): void {
    this.voices.forEach((voice, i) => {
      const { hz, loud } = tones[i];
      // below this there is nothing to be heard, and above it nothing that is pleasant
      const audible = hz > 18 && hz < 9000;
      voice.loud.turn(audible ? loud : 0, now);
      if (!audible || Math.abs(hz - voice.hz) < 0.0004 * hz) return;
      const { frequency } = voice.osc;
      if (Math.abs(hz - voice.hz) > GLIDE * voice.hz) {
        frequency.cancelScheduledValues(now);
        frequency.setValueAtTime(hz, now);
      } else frequency.setTargetAtTime(hz, now, 0.012);
      voice.hz = hz;
    });
  }

  stop(): void {
    for (const { osc } of this.voices) {
      osc.stop();
      osc.disconnect();
    }
  }
}

/** A noise that goes on all the time, as loud and as bright as it is wanted. */
export class Hiss implements Pick<Part, 'stop'> {
  private readonly source: AudioBufferSourceNode;
  private readonly bright: Knob;
  private readonly loud: Knob;

  constructor({ mixer, in: out }: Pick<Way, 'mixer' | 'in'>, loop: LoopName = 'noise', kind: BiquadFilterType = 'lowpass', q = 0.6) {
    const { ctx } = mixer;
    this.source = mixer.loop(loop);
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    this.source.connect(filter).connect(gain).connect(out);
    this.bright = new Knob(filter.frequency, 0.05);
    this.loud = new Knob(gain.gain, 0.05);
  }

  play({ loud, bright }: Noise, now: number): void {
    this.loud.turn(loud, now);
    if (loud) this.bright.turn(bright, now);
  }

  stop(): void {
    this.source.stop();
    this.source.disconnect();
  }
}

/** A filter that strengthens what is near one pitch, or weakens it. */
export function peaking(ctx: BaseAudioContext, hz: number, q: number, decibels: number): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = 'peaking';
  filter.frequency.value = hz;
  filter.Q.value = q;
  filter.gain.value = decibels;
  return filter;
}
