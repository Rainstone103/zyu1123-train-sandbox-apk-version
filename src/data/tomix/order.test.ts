import { describe, expect, it } from 'vitest';
import { partsOf } from '../../core/inventory';
import type { PlacedPiece } from '../../core/layout';
import { pose } from '../../core/math';
import { PIECES, getDef } from '../../core/pieces';
import { SAMPLES, sampleById } from '../../core/samples';
import { Stage, Track } from '../../core/samples/kit';
import { PIERS, SIGNAL_BOXES, WITH_PIERS, WITH_TRACK, inBox } from './boxes';
import { type Line, boxesOf, orderFor } from './order';

const orderOf = (pieces: PlacedPiece[]) => orderFor({ pieces, scenery: [] });
const layOut = (plan: string) => {
  const track = new Track();
  track.line(pose(-1100, 0), plan);
  return track.pieces;
};
/** So many pieces of a sort, each somewhere by itself. */
const lots = (def: string, count: number): PlacedPiece[] => Array.from({ length: count }, (_, i) => ({ id: `${def}-${i}`, def, pose: pose(0, 200 * i, 0, getDef(def).level) }));
/** The number of each line, how many it is about, how many of them come with others, and how many boxes that takes. */
const short = (lines: Line[]) => lines.map(({ no, wanted, given, boxes }) => [no, wanted.reduce((sum, { count }) => sum + count, 0), given, boxes]);

describe('what is in the boxes', () => {
  it('is known for every part of the track, for the piers and for the signals', () => {
    const numbers = [...PIECES.flatMap((def) => partsOf(def).map((part) => getDef(part).model!.no)), ...Object.values(PIERS.one), ...Object.values(PIERS.two), ...Object.values(SIGNAL_BOXES)];
    expect([...new Set(numbers)].filter((no) => !(inBox(no, no) > 0))).toEqual([]);
    for (const no of [...Object.keys(WITH_TRACK), ...WITH_PIERS]) expect(numbers).toContain(no);
    for (const { part, no } of PIECES.flatMap((def) => partsOf(def).map((part) => ({ part, no: getDef(part).model!.no })))) expect(inBox(no, part)).toBeGreaterThan(0);
  });
});

describe('an order', () => {
  it('is for whole boxes', () => {
    expect(short(orderOf(layOut('S280*4 S140 L280*5')).track)).toEqual([['1802', 4, 0, 1], ['1801', 1, 0, 1], ['1851', 5, 0, 2]]);
    expect(orderOf([])).toEqual({ track: [], piers: [], signals: [] });
    expect(boxesOf(orderOf(layOut('S280*4 S140 L280*5')).track)).toBe(4);
  });

  it('has one line for lengths that come in one box, and as many boxes as the one takes that is wanted most', () => {
    // two S37 in a box, and one of each of the others
    const pieces = [...lots('S37-WT', 5), ...lots('S47.5-WT', 1), ...lots('S18.5-WT', 2)];
    const [line, ...more] = orderOf(pieces).track;
    expect(more).toEqual([]);
    expect(line).toMatchObject({ no: '1798', wanted: [{ part: 'S47.5-WT', count: 1 }, { part: 'S37-WT', count: 5 }, { part: 'S18.5-WT', count: 2 }], boxes: 3 });
    expect(line.pieces).toHaveLength(8);
  });

  it('leaves out what comes with crossings and small points', () => {
    expect(short(orderOf([...lots('X37-90', 1), ...lots('S33', 3), ...lots('S18.5', 5)]).track)).toEqual([['1099', 8, 7, 1], ['1324', 1, 0, 1]]);
    expect(short(orderOf([...lots('X37-90', 1), ...lots('S33', 4)]).track)).toEqual([['1099', 4, 4, 0], ['1324', 1, 0, 1]]);
    expect(short(orderOf([...lots('PL140-30', 1), ...lots('PR140-30', 1), ...lots('C140-30', 5)]).track)).toEqual(expect.arrayContaining([['1112', 5, 2, 2]]));
    // nobody is given more than is wanted
    expect(short(orderOf([...lots('PL140-30', 3), ...lots('C140-30', 1)]).track)).toEqual(expect.arrayContaining([['1112', 1, 1, 0]]));
  });

  it('has the piers for a slope: a step, two sets of them for up and down in one box, and those of the full height', () => {
    // up by eleven steps, along for a while, and down again
    const { piers } = orderOf(layOut('S140+*11 S140*3 S140-*11'));
    expect(short(piers)).toEqual([['3020', 2, 0, 1], ['3234', 18, 0, 1], ['3235', 4, 2, 1]]);
    expect(piers.flatMap(({ spots }) => spots)).toHaveLength(24);
  });

  it('needs a second box of them for a second slope', () => {
    const up = layOut('S140+*11');
    const beside = up.map((piece) => ({ ...piece, id: `${piece.id}-b`, pose: { ...piece.pose, y: 300 } }));
    const third = up.map((piece) => ({ ...piece, id: `${piece.id}-c`, pose: { ...piece.pose, y: -300 } }));
    expect(short(orderOf([...up, ...beside]).piers)[1]).toEqual(['3234', 18, 0, 1]);
    expect(short(orderOf([...up, ...beside, ...third]).piers)[1]).toEqual(['3234', 27, 0, 2]);
  });

  it('takes the two piers that come with a bridge off the count, and has wide ones under two tracks', () => {
    expect(short(orderOf(lots('TB280', 1)).piers)).toEqual([['3235', 2, 2, 0]]);
    // these come without
    expect(short(orderOf(lots('TR70', 1)).piers)).toEqual([['3235', 2, 0, 1]]);
    expect(short(orderOf(lots('HDS280', 3)).piers)).toEqual([['3048', 6, 0, 2]]);
    expect(short(orderOf(lots('DTB280', 1)).piers)).toEqual([['3048', 2, 2, 0]]);
    expect(short(orderOf(layOut('DS280+*2')).piers)).toEqual([['3044', 2, 0, 1]]);
  });

  it('has the signals, each by its kind and where it stands', () => {
    const track = new Track();
    const run = track.line(pose(-800, 0), 'S280*5');
    const stage = new Stage(track.pieces, 1);
    stage.signal(run, 1, 100);
    stage.signal(run, 2, 100);
    stage.signal(run, 3, 100, { home: true });
    const { signals } = orderFor(stage.layout);
    expect(short(signals)).toEqual([['5564', 2, 0, 2], ['5562', 1, 0, 1]]);
    expect(signals[0].spots).toEqual(stage.items.slice(0, 2).map((item) => item.pose));
  });

  it('knows for every line which pieces on the table it is about', () => {
    for (const { build } of SAMPLES) {
      const { layout } = build();
      const { track, piers, signals } = orderFor(layout);
      expect(new Set(track.flatMap(({ pieces }) => pieces))).toEqual(new Set(layout.pieces.map(({ id }) => id)));
      for (const line of track) expect(line.wanted.reduce((sum, { count }) => sum + count, 0)).toBeGreaterThanOrEqual(new Set(line.pieces).size);
      for (const line of [...piers, ...signals]) expect(line.spots).toHaveLength(line.wanted[0].count);
      for (const line of [...track, ...piers, ...signals]) expect(line.boxes > 0 || line.given === line.wanted.reduce((sum, { count }) => sum + count, 0)).toBe(true);
    }
  });

  it('is right for a whole table, counted by hand', () => {
    // nine straights and eight curves, two points and the curve that follows each of them, and nine signals
    const { track, piers, signals } = orderFor(sampleById('town')!.build().layout);
    expect(short(track)).toEqual([['1802', 9, 0, 3], ['1853', 2, 0, 1], ['1851', 8, 0, 2], ['1272', 1, 0, 1], ['1271', 1, 0, 1]]);
    expect(piers).toEqual([]);
    expect(short(signals)).toEqual([['5564', 7, 0, 7], ['5562', 2, 0, 2]]);
  });
});
