import { EAST, type Stage, WEST, spaced } from './kit';

/** Blocks of a city, each 280 by 280 millimetres, to go between streets that lie one BLOCK apart. */

/** Two lengths of road and a crossing. */
export const BLOCK = 314;

/** Fills a block round the middle that it is given. */
export type Fill = (stage: Stage, cx: number, cy: number) => void;

export const shops: Fill = (stage, cx, cy) => {
  const xs = spaced(-105, 105, 70).map((x) => cx + x);
  stage.row('building', xs, cy - 114, WEST);
  stage.row('building', xs, cy + 114, EAST);
  stage.row('building', xs, cy - 62, EAST);
  stage.row('building', xs, cy + 62, WEST);
  stage.woods([cx - 110, cx + 110], [cy - 16, cy + 16], 4, 0);
};

export const offices: Fill = (stage, cx, cy) => {
  const xs = [-92, 0, 92].map((x) => cx + x);
  stage.row('tower', xs, cy - 100, WEST);
  stage.row('tower', xs, cy + 100, EAST);
  stage.row('building', [-110, 110].map((x) => cx + x), cy, WEST);
  stage.woods([cx - 60, cx + 60], [cy - 30, cy + 30], 5, 0);
};

export const homes: Fill = (stage, cx, cy) => {
  const xs = spaced(-108, 108, 54).map((x) => cx + x);
  for (const [dy, facing] of [[-117, WEST], [-72, EAST], [72, WEST], [117, EAST]] as const) stage.row('house', xs, cy + dy, facing);
  stage.row('house', [xs[0], xs[1], xs[3], xs[4]], cy - 4, WEST);
  stage.clump(cx, cy, 4, 22, 0);
};

export const park: Fill = (stage, cx, cy) => {
  stage.woods([cx - 105, cx + 105], [cy - 105, cy + 105], 14, 0.2);
};
