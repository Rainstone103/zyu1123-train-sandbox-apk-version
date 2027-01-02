import { create } from 'zustand';
import { jot, recall } from '../../app/memo';
import { Card } from './card';
import { Pace } from './pace';
import { CHOICES, type Choice, type Step } from './quality';

/** What has been learnt about this computer is kept, and the next time starts with it. So is how whoever plays wants to have it. */
const CARD = 'train-sandbox:pace';
const QUALITY = 'train-sandbox:quality';

/** A phone starts on automatic, so a slow graphics card can choose fewer pixels. It can still be changed in 设置. */

/** Some cards say by their name how much is to be expected of them: next to nothing if there is none at all, not much if they are only a corner of the processor, and a lot. */
const NAMES: [name: RegExp, able: number][] = [
  [/swiftshader|llvmpipe|basic render/i, 0.3],
  [/intel.*\b(u?hd|gma)\b|iris(?!.*xe)|radeon.*\b(graphics|vega)\b|radeon r\d/i, 2],
  [/\bapple m\d|\brtx\b|radeon rx [6-9]\d{3}/i, 16],
];

/** What the graphics card calls itself. */
export function cardName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
}

interface Pacing {
  pace: Pace;
  /** Whether this device looks like a low-end phone; null until the context has been met. */
  lowEnd: boolean | null;
  /** How the scene is drawn at the moment. */
  step: Step;
  choice: Choice;
  choose(choice: Choice, remember?: boolean): void;
  /** Begin with what the name of the graphics card says, unless this computer is known already. */
  meet(gl: WebGLRenderingContext | WebGL2RenderingContext): void;
  /** Take over what the pace has come to. */
  settle(): void;
  /** There is another layout on the table. */
  renew(): void;
}

export function lowEndDevice(gl: WebGLRenderingContext | WebGL2RenderingContext, name: string): boolean {
  const renderer = name.toLowerCase();
  if (/swiftshader|llvmpipe|basic render|softpipe/.test(renderer)) return true;
  const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number });
  const cores = nav?.hardwareConcurrency ?? 0;
  const memory = nav?.deviceMemory ?? 0;
  if (cores && cores <= 4) return true;
  if (memory && memory <= 3) return true;
  const texture = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;
  const weakGpu = /adreno.*\b(3\d\d|4\d\d|5\d\d|6[0-3]\d)\b|mali-(4|5|t|g3\d|g5[0-7])\b|powervr|videocore/i.test(name);
  if (weakGpu) return true;
  return texture <= 4096 && cores > 0 && cores <= 6;
}

export const usePace = create<Pacing>()((set, get) => {
  const known = Card.from(recall(CARD));
  // Phones range from fast to very slow; let the pace learn what this one can draw.
  const choice = CHOICES.find((one) => one === recall(QUALITY)) ?? 'auto';
  const pace = new Pace(known ?? undefined, choice);
  /** While something else keeps the card from its work, nothing is learnt about the card itself. */
  const remember = (): void => {
    if (!pace.card.isHeldUp) jot(CARD, String(pace.card));
  };
  return {
    pace,
    lowEnd: null,
    step: pace.step,
    choice,
    choose: (wanted, remember = true) => {
      if (remember) jot(QUALITY, wanted);
      pace.choose(wanted);
      set({ choice: wanted, step: pace.step });
    },
    meet: (gl) => {
      const own = known ? '' : cardName(gl);
      const able = NAMES.find(([name]) => name.test(own))?.[1];
      if (able) pace.card = new Card(able);
      const low = lowEndDevice(gl, own || cardName(gl));
      if (low && !recall(QUALITY)) get().choose('smooth', false);
      if (get().lowEnd !== low) set({ lowEnd: low });
    },
    settle: () => {
      if (get().step === pace.step) return;
      set({ step: pace.step });
      remember();
    },
    renew: () => {
      pace.renew();
      remember();
    },
  };
});
