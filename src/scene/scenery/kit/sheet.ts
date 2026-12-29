import * as THREE from 'three';
import { inked } from '../../drawing/ink';
import { Pass } from '../../drawing/pass';
import { dependsOnCountry, here } from './country';
import { SignPen } from './pen';
import { type Place, Room } from './room';

/**
 * Everything that is written or pictured in the street, from shop signs to the
 * fronts of vending machines, is on one large sheet, so that a whole town takes
 * a single material. A drawing is made the first time it is asked for.
 *
 * The sheet is on the graphics card only. It is far too large to be sent there
 * again whenever there is something new on it. So drawings are made on a
 * smaller board, which is sent over before the next picture, and they are
 * printed on the sheet from that.
 */

/** Every look there is fits on it, in whatever order they are asked for. */
const [WIDTH, HEIGHT] = [2048, 6656];
/** Hardly any table needs all of that, so it begins with its upper part, and gets longer when that is full. */
const LENGTHS = [2048, 4096, HEIGHT];
/** Room round each drawing, so that they do not run into each other seen from afar. */
const MARGIN = 6;

const empty = (length: number): THREE.WebGLRenderTarget =>
  Object.assign(new THREE.WebGLRenderTarget(WIDTH, length, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, anisotropy: 8, minFilter: THREE.LinearMipmapLinearFilter }), {
    scissorTest: true, // the place of one drawing is all that is touched at a time
  });
let sheet = empty(LENGTHS[0]);
const uFull = { value: HEIGHT / sheet.height };
const room = new Room(WIDTH, HEIGHT);

/** What all the buildings are made of. */
export const STREET = inked(sheet.texture, uFull);
/** The same for models drawn many at a time, which takes another variant of the shader. */
export const CROWD_STREET = inked(sheet.texture, uFull);

// ---------------------------------------------------------------------------
// From the board on to the sheet

interface Board {
  ctx: CanvasRenderingContext2D;
  room: Room;
  /** What is on it that belongs on the sheet, and where. */
  drawn: { from: Place; to: Place }[];
}

/** They are used once. As a rule one is enough for whatever is needed before a picture. */
let boards: Board[] = [];

/** Room for a drawing on a board. */
function onBoard(width: number, height: number): { board: Board; from: Place } {
  const board = boards.at(-1);
  const from = board?.room.take(width, height);
  if (board && from) return { board, from };
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, Math.max(1024, height)];
  boards.push({ ctx: canvas.getContext('2d')!, room: new Room(canvas.width, canvas.height), drawn: [] });
  return onBoard(width, height);
}

const known = { tBoard: { value: null as THREE.Texture | null }, uFrom: { value: new THREE.Vector4() }, uTo: { value: new THREE.Vector2() } };

/** Prints one drawing. Its outermost pixels carry on into the margin. */
export const PRINT = new Pass(
  /* glsl */ `
uniform sampler2D tBoard;
uniform ivec4 uFrom; // where the drawing is on the board: its lower left corner and its size
uniform ivec2 uTo;   // where that corner goes on the sheet

void main() {
  result = texelFetch(tBoard, uFrom.xy + clamp(ivec2(gl_FragCoord.xy) - uTo, ivec2(0), uFrom.zw - 1), 0);
}
`,
  known,
);

/** Go on with a longer sheet, on which there is all that is on this one. */
function lengthen(gl: THREE.WebGLRenderer, length: number): void {
  const short = sheet;
  sheet = empty(length);
  sheet.texture.generateMipmaps = false;
  known.tBoard.value = short.texture;
  known.uFrom.value.set(0, 0, WIDTH, short.height);
  known.uTo.value.set(0, length - short.height);
  sheet.scissor.set(0, length - short.height, WIDTH, short.height);
  PRINT.draw(gl, sheet);
  short.dispose();
  uFull.value = HEIGHT / length;
  for (const { uniforms } of [STREET, CROWD_STREET]) uniforms.uSheet.value = sheet.texture;
}

STREET.onBeforeRender = CROWD_STREET.onBeforeRender = (gl) => {
  if (!boards.length) return;
  const picture = gl.getRenderTarget(); // which is in the middle of being drawn
  const last = boards.at(-1)!.drawn.at(-1);
  const down = Math.max(...boards.flatMap(({ drawn }) => drawn.map(({ to }) => to.y + to.height + MARGIN)));
  const length = LENGTHS.find((length) => length >= down) ?? HEIGHT;
  if (length > sheet.height) lengthen(gl, length);
  for (const { ctx, drawn } of boards) {
    const board = new THREE.CanvasTexture(ctx.canvas);
    board.colorSpace = THREE.SRGBColorSpace;
    board.generateMipmaps = false;
    board.minFilter = THREE.NearestFilter;
    known.tBoard.value = board;
    for (const one of drawn) {
      const { from, to } = one;
      const [up, upTo] = [ctx.canvas.height - from.y - from.height, sheet.height - to.y - to.height];
      known.uFrom.value.set(from.x, up, from.width, from.height);
      known.uTo.value.set(to.x, upTo);
      sheet.scissor.set(to.x - MARGIN, upTo - MARGIN, to.width + 2 * MARGIN, to.height + 2 * MARGIN);
      // the smaller copies of the sheet, for looking at it from further off, are made once for all of them
      sheet.texture.generateMipmaps = one === last;
      PRINT.draw(gl, sheet);
    }
    board.dispose();
    ctx.canvas.width = 0;
  }
  boards = [];
  gl.setRenderTarget(picture);
};

// ---------------------------------------------------------------------------
// Drawings

/** A drawing on the sheet: its corner and size as parts of the whole, and its size on a model. */
export interface Drawing {
  at: readonly [u: number, v: number, du: number, dv: number];
  width: number;
  height: number;
}

const drawings = new Map<string, Drawing>();

/** Put one on the sheet that has been made, unless there is no room for it. */
function put({ drawn }: Board, from: Place): Drawing['at'] | null {
  const { width, height } = from;
  const spot = room.take(width + 2 * MARGIN, height + 2 * MARGIN);
  if (!spot) return null;
  const [x, y] = [spot.x + MARGIN, spot.y + MARGIN];
  drawn.push({ from, to: { x, y, width, height } });
  return [x / WIDTH, 1 - (y + height) / HEIGHT, width / WIDTH, height / HEIGHT];
}

/** The drawing of this name, `width` by `height` millimetres, made by `draw` if it is not there yet. */
export function drawing(name: string, width: number, height: number, draw: (pen: SignPen) => void, pxPerMm = 14): Drawing {
  const own = here(name, `${name} in China`);
  const there = drawings.get(own);
  if (there) return there;
  const { board, from } = onBoard(Math.round(width * pxPerMm), Math.round(height * pxPerMm));
  const pen = new SignPen(board.ctx, from, width, height, pxPerMm);
  const local = dependsOnCountry(() => draw(pen));
  pen.layDown();
  // what is alike in both countries is on the sheet only once
  const result = (!local && drawings.get(name)) || { at: put(board, from) ?? blank, width, height };
  drawings.set(own, result);
  if (!local) drawings.set(name, result);
  return result;
}

/** What a sign shows if there is no room left for it. */
const blank = drawing('blank', 1, 1, (pen) => pen.ground('#e8dfca'), 8).at;
