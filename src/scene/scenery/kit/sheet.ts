import { asTexture } from '../../drawing/build';
import { inked } from '../../drawing/ink';
import { dependsOnCountry, here } from './country';

/**
 * Everything that is written or pictured in the street, from shop signs to the
 * fronts of vending machines, is drawn on one large sheet, so that a whole
 * town takes a single material. A drawing is made the first time it is asked for.
 */

/** Every look there is fits on it, in whatever order they are asked for. */
const [WIDTH, HEIGHT] = [2048, 6656];
/** Room round each drawing, so that they do not run into each other seen from afar. */
const MARGIN = 6;

const canvas = document.createElement('canvas');
[canvas.width, canvas.height] = [WIDTH, HEIGHT];
const sheet = canvas.getContext('2d')!;
const texture = asTexture(canvas);

/** What all the buildings are made of. */
export const STREET = inked(texture);
/** The same for models drawn many at a time, which takes another variant of the shader. */
export const CROWD_STREET = inked(texture);

/** A drawing on the sheet: its corner and size as parts of the whole, and its size on a model. */
export interface Drawing {
  at: readonly [u: number, v: number, du: number, dv: number];
  width: number;
  height: number;
}

/** How far down the sheet is taken, from left to right: each entry holds from its `x` to the next one's. */
let taken: { x: number; y: number }[] = [{ x: 0, y: 0 }];

/** Room for a drawing, as high up as there is any, or null if there is none. */
function place(width: number, height: number): [number, number] | null {
  const [w, h] = [width + 2 * MARGIN, height + 2 * MARGIN];
  let [x, y] = [0, Infinity];
  for (const start of taken) {
    if (start.x + w > WIDTH) break;
    const top = Math.max(...taken.filter((t, i) => t.x < start.x + w && (taken[i + 1]?.x ?? WIDTH) > start.x).map((t) => t.y));
    if (top < y) [x, y] = [start.x, top];
  }
  if (y + h > HEIGHT) return null;
  const after = taken.filter((t) => t.x <= x + w).pop()!; // what the end of it stands on
  taken = [...taken.filter((t) => t.x < x), { x, y: y + h }, ...(x + w < WIDTH ? [{ x: x + w, y: after.y }] : []), ...taken.filter((t) => t.x > x + w)];
  return [x + MARGIN, y + MARGIN];
}

const drawings = new Map<string, Drawing>();

/** Put one on the sheet that has been made. */
function put({ canvas: made }: SignPen): Drawing['at'] | null {
  const spot = place(made.width, made.height);
  if (!spot) return null;
  const [x, y] = spot;
  // stretched a little first, so that its colours carry on into the margin
  sheet.drawImage(made, x - MARGIN, y - MARGIN, made.width + 2 * MARGIN, made.height + 2 * MARGIN);
  sheet.clearRect(x, y, made.width, made.height);
  sheet.drawImage(made, x, y);
  texture.needsUpdate = true;
  return [x / WIDTH, 1 - (y + made.height) / HEIGHT, made.width / WIDTH, made.height / HEIGHT];
}

/** The drawing of this name, `width` by `height` millimetres, made by `draw` if it is not there yet. */
export function drawing(name: string, width: number, height: number, draw: (pen: SignPen) => void, pxPerMm = 14): Drawing {
  const own = here(name, `${name} in China`);
  const known = drawings.get(own);
  if (known) return known;
  const pen = new SignPen(width, height, pxPerMm);
  const local = dependsOnCountry(() => draw(pen));
  // what is alike in both countries is on the sheet only once
  const result = (!local && drawings.get(name)) || { at: put(pen) ?? blank, width, height };
  drawings.set(own, result);
  if (!local) drawings.set(name, result);
  return result;
}

// ---------------------------------------------------------------------------
// Lettering

/** The hands that sign writers work in: the first typefaces of each come with a Mac, then follow their like on Windows and on Linux. */
const TYPES = {
  /** Thick, for whoever wants to be read from the end of the street. */
  heavy: ['800', '"Toppan Bunkyu Midashi Gothic", "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif'],
  plain: ['600', '"Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif'],
  round: ['700', '"Tsukushi A Round Gothic", "Hiragino Maru Gothic ProN", "HGMaruGothicMPRO", "Yu Gothic", "Noto Sans CJK JP", sans-serif'],
  mincho: ['800', '"Toppan Bunkyu Midashi Mincho", "Hiragino Mincho ProN", "Yu Mincho", "STZhongsong", "SimSun", "Noto Serif CJK JP", serif'],
  /** Square and broad, as cut into wooden boards. */
  clerk: ['400', '"Baoli TC", "Baoli SC", "Hiragino Mincho ProN", "KaiTi", "Yu Mincho", "Noto Serif CJK JP", serif'],
  /** Written with a brush. */
  brush: ['700', '"Xingkai TC", "Xingkai SC", "YuKyokasho", "Hiragino Mincho ProN", "KaiTi", "UD Digi Kyokasho NK-B", "Yu Mincho", serif'],
  /** The neat hand of schoolbooks. */
  school: ['700', '"YuKyokasho", "Klee", "Hiragino Mincho ProN", "UD Digi Kyokasho NK-B", "KaiTi", "Yu Mincho", serif'],
  /** For what is written in China: thick, with round ends, with feet, cut into wood, and written with a brush or a pen. */
  hei: ['700', '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'],
  yuan: ['700', '"Yuanti SC", "YouYuan", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'],
  song: ['900', '"Songti SC", "STZhongsong", "SimSun", "Noto Serif CJK SC", serif'],
  li: ['400', '"Baoli SC", "STLiti", "LiSu", "Kaiti SC", "KaiTi", "Noto Serif CJK SC", serif'],
  xing: ['700', '"Xingkai SC", "STXingkai", "Kaiti SC", "KaiTi", "Noto Serif CJK SC", serif'],
  kai: ['700', '"Kaiti SC", "STKaiti", "KaiTi", "Noto Serif CJK SC", serif'],
  latin: ['700', '"Avenir Next", "Helvetica Neue", "Arial", sans-serif'],
  roman: ['700', '"Palatino", "Palatino Linotype", "Georgia", serif'],
} as const;
type Type = keyof typeof TYPES;

/** What the sign writers of China take instead: a typeface made for Japan lacks many of their letters, and writes others in its own way. */
const CHINESE: Partial<Record<Type, Type>> = { heavy: 'hei', plain: 'hei', round: 'yuan', mincho: 'song', clerk: 'li', brush: 'xing', school: 'kai' };

export interface Lettering {
  type?: Type;
  /** Made to fit if it would be longer than this: narrower at first, and then smaller. */
  max?: number;
  /** A line round every letter: its colour, and its width as a part of the size of the letters. */
  edge?: readonly [color: string, width: number];
  /** Space between letters, as a part of their size. */
  apart?: number;
}

/** Letters narrower than this are hard to read, and ugly. */
const NARROW = 0.82;

/** These are written upright on a sign that reads across, and lie on their side on one that reads down. */
const LYING = new Set('ーｰ〜~-–—…（）()「」');
/** Small kana and points stand in the upper right corner of their square when they are written downwards. */
const SMALL = new Set('ぁぃぅぇぉっゃゅょァィゥェォッャュョ、。');

/** A canvas in millimetres with y up and x to the right, for drawing signs on. */
export class SignPen {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
    private readonly px: number,
  ) {
    this.canvas.width = Math.round(width * px);
    this.canvas.height = Math.round(height * px);
    this.ctx = this.canvas.getContext('2d')!;
    this.upright();
  }

  private upright(): void {
    this.ctx.setTransform(this.px, 0, 0, -this.px, 0, this.canvas.height);
  }

  /** Paint all of it. Signs are left slightly see-through, which asks the pen to draw no lines on them. */
  ground(color: string): this {
    this.ctx.globalAlpha = 0.8;
    this.fill(0, this.width, 0, this.height, color);
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-atop';
    return this;
  }

  fill(x0: number, x1: number, y0: number, y1: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    return this;
  }

  round(x0: number, x1: number, y0: number, y1: number, r: number, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.roundRect(x0, y0, x1 - x0, y1 - y0, r);
    this.ctx.fill();
    return this;
  }

  /** A line of the given width just inside a rectangle. */
  frame(x0: number, x1: number, y0: number, y1: number, width: number, color: string): this {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.strokeRect(x0 + width / 2, y0 + width / 2, x1 - x0 - width, y1 - y0 - width);
    return this;
  }

  disc(x: number, y: number, r: number, color: string, ry = r): this {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    this.ctx.fill();
    return this;
  }

  ring(x: number, y: number, r: number, width: number, color: string): this {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.stroke();
    return this;
  }

  poly(points: ReadonlyArray<readonly [number, number]>, color: string): this {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    for (const [x, y] of points) this.ctx.lineTo(x, y);
    this.ctx.closePath();
    this.ctx.fill();
    return this;
  }

  line(points: ReadonlyArray<readonly [number, number]>, width: number, color: string): this {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.lineJoin = this.ctx.lineCap = 'round';
    this.ctx.beginPath();
    for (const [x, y] of points) this.ctx.lineTo(x, y);
    this.ctx.stroke();
    return this;
  }

  /** Upright stripes of two colours, as on an awning. */
  stripes(count: number, ...colors: string[]): this {
    const each = this.width / count;
    for (let i = 0; i < count; i++) this.fill(i * each, (i + 1) * each + 0.01, 0, this.height, colors[i % colors.length]);
    return this;
  }

  private letters(type: Type, size: number): number {
    const chinese = CHINESE[type];
    const [weight, family] = TYPES[chinese ? here(type, chinese) : type];
    this.ctx.font = `${weight} ${size * this.px}px ${family}`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    return size * this.px;
  }

  /** One letter or a whole word round a point in pixels. */
  private ink(text: string, x: number, y: number, em: number, color: string, edge: Lettering['edge'], max?: number): void {
    if (edge) {
      this.ctx.strokeStyle = edge[0];
      this.ctx.lineWidth = edge[1] * em * 2;
      this.ctx.lineJoin = 'round';
      this.ctx.strokeText(text, x, y, max);
    }
    this.ctx.fillStyle = color;
    this.ctx.fillText(text, x, y, max);
  }

  /** A line of lettering that reads across, its middle at (x, y). */
  text(text: string, x: number, y: number, size: number, color: string, { type = 'heavy', max, edge, apart = 0 }: Lettering = {}): this {
    let em = this.letters(type, size);
    this.ctx.save();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.letterSpacing = `${apart * em}px`;
    const fits = max === undefined ? 1 : (max * this.px) / this.ctx.measureText(text).width;
    if (fits < NARROW) {
      em = this.letters(type, (size * fits) / NARROW);
      this.ctx.letterSpacing = `${apart * em}px`;
    }
    // the space after the last letter would push the whole line to one side
    this.ink(text, x * this.px + (apart * em) / 2, this.canvas.height - y * this.px, em, color, edge, max === undefined ? undefined : max * this.px);
    this.ctx.restore();
    this.ctx.letterSpacing = '0px';
    return this;
  }

  /** Lettering that reads downwards. Its middle is at x, and the first letter begins at `top`. */
  down(text: string, x: number, top: number, size: number, color: string, { type = 'heavy', max, edge, apart = 0 }: Lettering = {}): this {
    const letters = [...text];
    const step = Math.min(size * (1 + apart), max === undefined ? Infinity : (max - size) / Math.max(letters.length - 1, 1));
    const fits = Math.min(size, step);
    const em = this.letters(type, fits);
    this.ctx.save();
    letters.forEach((letter, i) => {
      const small = SMALL.has(letter) ? 0.12 * em : 0;
      this.ctx.setTransform(1, 0, 0, 1, x * this.px + small, this.canvas.height - (top - fits / 2 - i * step) * this.px - small);
      if (LYING.has(letter)) this.ctx.rotate(Math.PI / 2);
      this.ink(letter, 0, 0, em, color, edge);
    });
    this.ctx.restore();
    return this;
  }
}

/** What a sign shows if there is no room left for it. */
const blank = put(new SignPen(1, 1, 8).ground('#e8dfca'))!;
