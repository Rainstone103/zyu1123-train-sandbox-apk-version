import type { PieceDef } from './pieces';

/** The table that everything stands on: where its four edges are, in millimetres. */
export interface Board {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** A table of a certain size with the origin in the middle of it. */
export const tableOf = (width: number, depth: number): Board => ({ west: -width / 2, east: width / 2, south: -depth / 2, north: depth / 2 });

/** The table as it comes, before anybody makes it larger or smaller. */
export const BOARD: Board = tableOf(2400, 1200);

export const widthOf = ({ west, east }: Board): number => east - west;
export const depthOf = ({ south, north }: Board): number => north - south;
export const middleOf = ({ west, east, south, north }: Board): [x: number, y: number] => [(west + east) / 2, (south + north) / 2];

/** Is a spot on the table, and no nearer than `margin` to any edge of it? */
export const holds = ({ west, east, south, north }: Board, x: number, y: number, margin = 0): boolean =>
  x >= west + margin && x <= east - margin && y >= south + margin && y <= north - margin;

/** Half the width of a roadbed, with a little to spare. */
const ROADBED = { t: 10, k: 13 };

/** How much of the table a piece takes up to either side of the middle of its track. A hill needs more than a roadbed. */
export const besideTrack = ({ system, half = 0, cover = 0 }: PieceDef): number => Math.max(ROADBED[system], half, cover);

/** No side of the table is shorter or longer than this. */
export const LEAST = 300;
/** How large the table may be with the large-map mod on. */
export const MOST = 9600;
/** How large it may be when the large-map mod is off. */
export const DEFAULT_MOST = 4800;
/** Where the large-map mod is kept. */
export const LARGE_MAP = 'train-sandbox:large-map';
let largeMap = false;
try {
  largeMap = globalThis.localStorage?.getItem(LARGE_MAP) === 'on';
} catch {
  /* no storage, as in tests */
}
/** The longest side the table may currently be made. */
export const boardMost = (): number => (largeMap ? MOST : DEFAULT_MOST);
/** Remembered by the large-map mod when the settings are changed. */
export const setLargeMap = (on: boolean): void => void (largeMap = on);
