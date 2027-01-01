import { describe, expect, it } from 'vitest';
import { BOARD, type Board, DEFAULT_MOST, LEAST, MOST, boardMost, depthOf, setLargeMap, tableOf, widthOf } from './board';
import type { Layout } from './layout';
import { pose } from './math';
import { contentsOf, holding, resized, withEdge } from './resize';

const straight = (x: number, y: number) => ({ id: `p${x}:${y}`, def: 'S280', pose: pose(x, y) });
const laid = (board: Board, ...at: [number, number][]): Layout => ({ board, pieces: at.map(([x, y]) => straight(x, y)), scenery: [] });

describe('the size of the table', () => {
  it('grows and shrinks evenly to both sides', () => {
    const empty = laid(BOARD);
    expect(resized(empty, 3600, 900)).toEqual(tableOf(3600, 900));
    expect(resized(empty, 5, 99999)).toEqual(tableOf(LEAST, DEFAULT_MOST));
    // one that is off the middle stays where it is
    expect(resized({ ...empty, board: { west: 0, east: 1000, south: 0, north: 500 } }, 800, 500)).toEqual({ west: 100, east: 900, south: 0, north: 500 });
  });

  it('never leaves anything hanging over an edge', () => {
    // a straight in the west, 280 mm long with half a roadbed round it
    const layout = laid(BOARD, [-1100, 300]);
    expect(contentsOf(layout)).toEqual({ west: -1110, east: -810, south: 290, north: 310 });
    const small = resized(layout, 600, 400);
    expect([widthOf(small), depthOf(small)]).toEqual([600, 400]);
    expect(small).toEqual({ west: -1110, east: -510, south: -90, north: 310 });
    // two of them far apart hold it open
    const wide = laid(BOARD, [-1100, 300], [700, -500]);
    expect(widthOf(resized(wide, 600, 400))).toBe(1110 + 990);
  });

  it('counts scenery by the ground it covers', () => {
    const layout: Layout = { board: BOARD, pieces: [], scenery: [{ id: 'h', kind: 'house', pose: pose(0, 0, Math.PI / 2), variant: 0 }, { id: 't', kind: 'tree', pose: pose(100, 0), variant: 0 }] };
    expect(contentsOf(layout)).toEqual({ west: -21, east: 105, south: -26, north: 26 });
    expect(contentsOf({ pieces: [], scenery: [] })).toBeNull();
  });

  it('follows the edge that is dragged, and stops at what is in the way', () => {
    const layout = laid(BOARD, [-100, 0]);
    expect(withEdge(layout, 'east', 1500)).toEqual({ ...BOARD, east: 1500 });
    expect(withEdge(layout, 'east', 0)).toEqual({ ...BOARD, east: 190 });
    expect(withEdge(layout, 'west', 0)).toEqual({ ...BOARD, west: -110 });
    expect(withEdge(layout, 'north', -900)).toEqual({ ...BOARD, north: 10 });
    expect(withEdge(layout, 'south', -9000)).toEqual({ ...BOARD, south: 600 - DEFAULT_MOST });
    expect(withEdge(laid(BOARD), 'west', 1190)).toEqual({ ...BOARD, west: 1200 - LEAST });
  });

  it('can be made larger when the large-map mod is on', () => {
    setLargeMap(true);
    try {
      expect(boardMost()).toBe(MOST);
      expect(resized(laid(BOARD), 5, 99999)).toEqual(tableOf(LEAST, MOST));
    } finally {
      setLargeMap(false);
    }
  });

  it('takes in what a damaged table would have left outside', () => {
    expect(holding(laid(tableOf(300, 300), [500, 0]))).toEqual({ west: -150, east: 790, south: -150, north: 150 });
    expect(holding(laid(BOARD, [500, 0]))).toEqual(BOARD);
  });
});
