import { describe, expect, it } from 'vitest';
import { BOARD } from './board';
import { type SceneryItem, buildTopology } from './layout';
import { type Pose, pose } from './math';
import { getDef } from './pieces';
import { type Run, Stage, Track, placeOn } from './samples/kit';
import { getSceneryDef, sceneryConflict, tracksidePose } from './scenery';
import { blockOf, hasTrack, signalsAt, signalsOn, waysFrom } from './signals';
import { trackBeyond } from './traffic';
import { type Switches, placeTrain } from './train';

/** A table with a line on it and signals beside that. */
function lay(plan: string, dress: (stage: Stage, run: Run) => void, from: Pose = pose(-900, 0)) {
  const track = new Track();
  const run = track.line(from, plan);
  const stage = new Stage(track.pieces, 1);
  dress(stage, run);
  return { run, stage, topo: buildTopology(stage.layout) };
}

/** The signals that a train meets, and how far from its front they are. */
function met(topo: ReturnType<typeof buildTopology>, at: ReturnType<typeof placeOn>, dir: 1 | -1, length: number, switches: Switches = {}): [string, number][] {
  const { train } = placeTrain(topo, switches, at, 100)!;
  const found: [string, number][] = [];
  let before = 0;
  for (const here of trackBeyond(topo, switches, train, dir, length)) {
    for (const { id, after } of signalsOn(topo, here)) found.push([id, Math.round(before + after)]);
    before += Math.abs(here.to - here.from);
  }
  return found;
}

describe('which track a signal is for', () => {
  it('is for the trains that have it to their left', () => {
    const { topo, run, stage } = lay('S280*4', (s, line) => {
      s.signal(line, 1, 140);
      s.signal(line, 2, 140, { back: true });
    });
    const [forth, back] = stage.items;
    expect([forth.pose.y, back.pose.y]).toEqual([expect.closeTo(18.1, 9), expect.closeTo(-18.1, 9)]);
    expect(signalsAt(topo)).toEqual([forth.id, back.id]);
    // 420 mm from the beginning of the line, and 700 mm
    expect(met(topo, placeOn(run, 0, 120), 1, 900)).toEqual([[forth.id, 300]]);
    expect(met(topo, placeOn(run, 3, 160, true), 1, 900)).toEqual([[back.id, 300]]);
    // the rear of a train leads when it runs backwards
    expect(met(topo, placeOn(run, 3, 200), -1, 900)).toEqual([[back.id, 240]]);
  });

  it('is met once at a joint, whichever of the two pieces it was put beside', () => {
    for (const [n, along] of [[1, 280], [2, 0]]) {
      const { topo, run, stage } = lay('S280*4', (s, line) => s.signal(line, n, along));
      expect(met(topo, placeOn(run, 0, 120), 1, 900)).toEqual([[stage.items[0].id, 440]]);
      // and has been passed by a train that stands right at it
      expect(met(topo, placeOn(run, 1, 280), 1, 900)).toEqual([]);
      expect(met(topo, placeOn(run, 2, 0), 1, 900)).toEqual([]);
    }
  });

  it('is found on curves, on both tracks of a double piece and up on a viaduct', () => {
    const { topo, run, stage } = lay('L317*2 S280 L541*3', (s, line) => {
      s.signal(line, 1, 105);
      s.signal(line, 3, 70, { back: true });
    }, pose(-300, -590));
    expect(met(topo, placeOn(run, 0, 150), 1, 1500)).toEqual([[stage.items[0].id, Math.round(317 * (Math.PI / 4) - 150 + 105)]]);
    expect(signalsAt(topo)).toHaveLength(2);

    const double = lay('DS280*2', () => undefined);
    const between = tracksidePose(double.run.laid.map(({ piece }) => piece), -700, -10, getSceneryDef('signal'), 40)!;
    const beside = tracksidePose(double.run.laid.map(({ piece }) => piece), -700, 10, getSceneryDef('signal'), 40)!;
    for (const [at, dir] of [[between, -1], [beside, 1]] as const) {
      const item: SceneryItem = { id: 'x', kind: 'signal', pose: at, variant: 0 };
      expect(sceneryConflict(item, double.run.laid.map(({ piece }) => piece), [], BOARD)).toBeNull();
      const both = buildTopology({ pieces: double.run.laid.map(({ piece }) => piece), scenery: [item] });
      expect(signalsAt(both)).toEqual(['x']);
      const [here] = trackBeyond(both, {}, placeTrain(both, {}, { piece: double.run.laid[0].piece.id, path: 0, s: 110, dir }, 100)!.train, 1, 100);
      expect(signalsOn(both, here)).toEqual([{ id: 'x', after: expect.closeTo(dir > 0 ? 100 : 20, 6) }].filter(() => dir > 0));
    }

    const up = lay('S280+*6 S280*2', (s, line) => s.signal(line, 6, 140));
    expect(up.stage.items[0].pose.z).toBeCloseTo(55, 6);
    expect(met(up.topo, placeOn(up.run, 5, 200), 1, 300)).toHaveLength(1);
  });

  it('is for none if its track has been taken away', () => {
    const { topo, stage } = lay('S280*2', (s, line) => s.signal(line, 1, 140));
    const bare = buildTopology({ pieces: [topo.pieces.get('s1')!], scenery: stage.items });
    expect(hasTrack(topo, stage.items[0].id)).toBe(true);
    expect(hasTrack(bare, stage.items[0].id)).toBe(false);
    expect(signalsAt(bare)).toEqual([]);
  });

  it('may stand between two tracks 37 mm apart, for the one that it faces', () => {
    const track = new Track();
    const near = track.line(pose(-600, 0), 'S280*3');
    const far = track.line(pose(-600, 37), 'S280*3');
    const stage = new Stage(track.pieces, 1);
    stage.signal(near, 1, 70); // eastbound, on the left: between the two
    const topo = buildTopology(stage.layout);
    expect(met(topo, placeOn(near, 0, 150), 1, 500)).toEqual([[stage.items[0].id, 200]]);
    expect(met(topo, placeOn(far, 0, 150), 1, 500)).toEqual([]);
    expect(met(topo, placeOn(far, 2, 100, true), 1, 500)).toEqual([]);
  });
});

describe('the block of a signal', () => {
  it('reaches to the next one the same way, or to the end of the line', () => {
    const { topo, stage } = lay('S280*4', (s, line) => {
      s.signal(line, 0, 140);
      s.signal(line, 1, 140, { back: true });
      s.signal(line, 2, 140);
    });
    const [first, , last] = stage.items;
    expect(blockOf(topo, {}, first.id)).toMatchObject({ next: last.id, length: expect.closeTo(560, 6), throws: [], home: false });
    expect(blockOf(topo, {}, last.id)).toMatchObject({ next: null, length: expect.closeTo(420, 6) });
    // worked out only once
    const switches = {};
    expect(blockOf(topo, switches, first.id)).toBe(blockOf(topo, switches, first.id));
  });

  it('is half of a ring if it is the only one there', () => {
    const { topo, stage } = lay('L280*4 S280*3 L280*4 S280*3', (s, line) => s.signal(line, 5, 0));
    const round = 2 * Math.PI * 280 + 6 * 280;
    const { next, length, track } = blockOf(topo, {}, stage.items[0].id);
    expect(next).toBe(stage.items[0].id);
    expect(length).toBeCloseTo(round / 2, 6);
    expect(track.reduce((sum, { from, to }) => sum + Math.abs(to - from), 0)).toBeCloseTo(round / 2, 6);
  });

  it('goes the way the points lie, and knows of those that lie against it', () => {
    const track = new Track();
    const west = track.split('L', pose(-600, 0));
    const main = track.line(west.on, 'S280*3');
    const east = track.merge('R', main.end);
    const loop = track.line(west.off, 'R541 S280*2 R541');
    const lead = track.line(pose(-600, 0, Math.PI), 'S280*2');
    const on = track.line(east.on, 'S280*2');
    const stage = new Stage(track.pieces, 1);
    stage.signal(lead, 0, 0, { back: true, home: true });
    stage.signal(main, 2, 105);
    stage.signal(loop, 2, 210);
    stage.signal(on, 1, 70);
    const topo = buildTopology(stage.layout);
    const [home, straight, side, away] = stage.items.map(({ id }) => id);

    // trains can pass each other in the station
    expect(blockOf(topo, {}, home)).toMatchObject({ home: true, next: straight, throws: [], station: true });
    expect(blockOf(topo, { [west.piece.id]: 1 }, home)).toMatchObject({ next: side, throws: [], station: true });
    expect(blockOf(topo, {}, straight)).toMatchObject({ next: away, throws: [], station: false });
    expect(blockOf(topo, {}, side)).toMatchObject({ next: away, throws: [{ piece: east.piece.id, state: 1 }] });
    // what comes along the single line matters to whoever is to go out on it, up to the end of that
    expect([...blockOf(topo, {}, straight).beyond.keys()]).toEqual([`${on.laid[1].piece.id}:0`]);

    const [present, other, ...more] = waysFrom(topo, {}, home);
    expect(more).toEqual([]);
    expect(present).toMatchObject({ throws: [], block: { next: straight } });
    expect(other).toMatchObject({ throws: [{ piece: west.piece.id, state: 1 }], block: { next: side } });
    expect(waysFrom(topo, {}, straight)).toHaveLength(1);
  });

  it('finds every track of a station, those for which the fewest points are thrown first', () => {
    const track = new Track();
    const lead = track.line(pose(-800, 0), 'S280');
    const first = track.split('L', lead.end);
    const one = track.line(first.on, 'S140*4');
    const second = track.split('L', first.off);
    const two = track.line(second.on, 'S140*4');
    const three = track.line(second.off, 'S140*4');
    const stage = new Stage(track.pieces, 1);
    stage.signal(lead, 0, 140, { home: true });
    for (const run of [one, two, three]) stage.signal(run, 3, 70);
    const topo = buildTopology(stage.layout);
    const [home, ...exits] = stage.items.map(({ id }) => id);
    const ways = waysFrom(topo, {}, home);
    expect(ways.map(({ block }) => block.next)).toEqual(exits);
    expect(ways.map(({ throws }) => throws.length)).toEqual([0, 1, 2]);
    // whichever way they lie at first
    const lie = { [first.piece.id]: 1, [second.piece.id]: 1 };
    expect(waysFrom(topo, lie, home).map(({ block }) => block.next)).toEqual([exits[2], exits[0], exits[1]]);
  });
});

describe('a signal', () => {
  it('stands beside plain track and on viaducts, not beside points, on bridges or in tunnels', () => {
    const signal = getSceneryDef('signal');
    const beside = (def: string) => tracksidePose([{ id: 'a', def, pose: pose() }], 60, 20, signal, 40);
    for (const def of ['S280', 'C280-45', 'DS280', 'HS280', 'S280-SL', 'C140-60', 'S280^20']) expect(beside(def), def).not.toBeNull();
    for (const def of ['PL541-15', 'PY280-15', 'X37-90', 'TN140', 'TB280']) expect(beside(def), def).toBeNull();
    // further off where the ends of the cars swing out
    expect(getDef('C140-60').half ?? 0).toBeLessThan(20);
    expect(Math.hypot(beside('C140-60')!.x, beside('C140-60')!.y - 140)).toBeLessThan(140 - 21);
  });
});
