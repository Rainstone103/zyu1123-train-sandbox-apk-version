import { type Board, LEAST, besideTrack, boardMost } from './board';
import { type Layout, pieceTrace } from './layout';
import { clamp } from './math';
import { getDef } from './pieces';
import { getSceneryDef, groundCorners } from './scenery';

/** Larger and smaller tables. Nothing on them is ever cut off: a table shrinks only as far as what stands on it. */

export type Edge = keyof Board;

/** From where to where along one side of the table. */
type Side = readonly [from: number, to: number];

/** The smallest table, in whole millimetres, that everything on this one would stand on. Null if there is nothing on it. */
export function contentsOf({ pieces, scenery }: Pick<Layout, 'pieces' | 'scenery'>): Board | null {
  const all: Board = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
  const take = (x: number, y: number, margin: number): void => {
    all.west = Math.min(all.west, Math.floor(x - margin));
    all.east = Math.max(all.east, Math.ceil(x + margin));
    all.south = Math.min(all.south, Math.floor(y - margin));
    all.north = Math.max(all.north, Math.ceil(y + margin));
  };
  for (const piece of pieces) {
    const { points } = pieceTrace(piece);
    const margin = besideTrack(getDef(piece.def));
    for (let i = 0; i < points.length; i += 2) take(points[i], points[i + 1], margin);
  }
  for (const item of scenery) {
    const { footprint } = getSceneryDef(item.kind);
    if (footprint.shape === 'circle') take(item.pose.x, item.pose.y, footprint.r);
    else for (const [x, y] of groundCorners(item) ?? []) take(x, y, 0);
  }
  return pieces.length || scenery.length ? all : null;
}

/** One side of the table made `want` long. Its middle stays where it is, as far as what stands on it allows. */
function stretched([from, to]: Side, want: number, held: Side | null): Side {
  const heldSize = held ? held[1] - held[0] : 0;
  const size = clamp(Math.max(want, heldSize), LEAST, Math.max(boardMost(), heldSize));
  const start = (from + to - size) / 2;
  const at = held ? clamp(start, held[1] - size, held[0]) : start;
  return [at, at + size];
}

/** The table of a layout made so wide and so deep, or as nearly so as can be. */
export function resized({ board, ...rest }: Layout, width: number, depth: number): Board {
  const held = contentsOf(rest);
  const [west, east] = stretched([board.west, board.east], width, held && [held.west, held.east]);
  const [south, north] = stretched([board.south, board.north], depth, held && [held.south, held.north]);
  return { west, east, south, north };
}

/** The table of a layout with one of its edges moved to `to`, or as far that way as it can go. */
export function withEdge({ board, ...rest }: Layout, edge: Edge, to: number): Board {
  const held = contentsOf(rest);
  const across = edge === 'west' ? 'east' : edge === 'east' ? 'west' : edge === 'south' ? 'north' : 'south';
  const far = board[across];
  const most = Math.max(boardMost(), Math.abs(board[edge] - far), held ? Math.abs(held[edge] - far) : 0);
  if (edge === 'east' || edge === 'north') return { ...board, [edge]: clamp(to, Math.max(far + LEAST, held?.[edge] ?? -Infinity), far + most) };
  return { ...board, [edge]: clamp(to, far - most, Math.min(far - LEAST, held?.[edge] ?? Infinity)) };
}

/** The table of a layout, made larger if anything stands over an edge of it. */
export function holding({ board, ...rest }: Layout): Board {
  const held = contentsOf(rest);
  if (!held) return board;
  return {
    west: Math.min(board.west, held.west), east: Math.max(board.east, held.east), south: Math.min(board.south, held.south), north: Math.max(board.north, held.north),
  };
}

export const sameBoard = (a: Board, b: Board): boolean => a.west === b.west && a.east === b.east && a.south === b.south && a.north === b.north;
