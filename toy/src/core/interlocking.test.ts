import { describe, expect, it } from 'vitest';
import { type Topology, buildTopology } from './layout';
import { aspectsOf, barredBy, presenceOf, wayRound } from './interlocking';
import { pose } from './math';
import { type Run, Stage, Track, placeOn } from './samples/kit';
import { STAND_OFF, blockOf } from './signals';
import { holdOf } from './traffic';
import { type Switches, type TrainState, placeTrain } from './train';
import { toHold, wayAhead } from './way';

/** A single line across the table with a station in the middle of it, where there are two tracks, and signals for both ways. */
function station() {
  const track = new Track();
  const west = track.split('L', pose(-420, 0));
  const main = track.line(west.on, 'S280*2');
  const east = track.merge('R', main.end);
  const loop = track.line(west.off, 'R541 S280 R541');
  const near = track.line(pose(-420, 0, Math.PI), 'S280*2 S70');
  const far = track.line(east.on, 'S280*2 S70');
  const stage = new Stage(track.pieces, 1);
  const signal = (...args: Parameters<Stage['signal']>): string => {
    stage.signal(...args);
    return stage.items.at(-1)!.id;
  };
  const signals = {
    // eastbound: into the station, and out of it from either track
    intoFromWest: signal(near, 0, 35, { back: true, home: true }),
    mainEast: signal(main, 1, 105),
    loopEast: signal(loop, 1, 245),
    // and westbound
    intoFromEast: signal(far, 0, 35, { back: true, home: true }),
    mainWest: signal(main, 0, 175, { back: true }),
    loopWest: signal(loop, 1, 35, { back: true }),
  };
  return { topo: buildTopology(stage.layout), points: { west: west.piece.id, east: east.piece.id }, main, loop, near, far, signals };
}
const place = station();
const { topo, signals } = place;

/** A train of 200 mm with its front so far into a piece of a run. */
const at = (run: Run, n: number, along: number, back = false, switches: Switches = {}): TrainState => placeTrain(topo, switches, placeOn(run, n, along, back), 200)!.train;

/** The same as the signals know of it: it goes the way it faces unless it is to stay there. */
const seen = (id: number, train: TrainState, { claim = 0, goes = true, switches = {} as Switches, view = topo as Topology } = {}) =>
  presenceOf(view, switches, holdOf(view, switches, id, train, claim), train, 1, goes);

const minding = { present: [] as ReturnType<typeof seen>[], held: [] as string[], late: 0, permit: null, first: () => null };
const barred = (signal: string, present: ReturnType<typeof seen>[], switches: Switches = {}, held: string[] = []) => barredBy(topo, switches, blockOf(topo, switches, signal), present, held);

describe('who may pass a signal', () => {
  it('nobody while another train is in its block', () => {
    const inside = seen(7, at(place.main, 1, 60), { goes: false });
    expect(barred(signals.intoFromWest, [inside])).toBe(7);
    // not if the points lead to the other track
    expect(barred(signals.intoFromWest, [inside], { [place.points.west]: 1 })).toBeNull();
    // and its rear has to be out of it
    expect(barred(signals.intoFromWest, [seen(7, at(place.main, 1, 250))])).toBe(7);
    expect(barred(signals.intoFromWest, [seen(7, at(place.far, 0, 60))])).toBeNull();
  });

  it('nobody while a train has been let into the block, or means to go through the rest of it', () => {
    const outside = at(place.near, 1, 100, true);
    expect(barred(signals.intoFromEast, [seen(3, outside)])).toBeNull();
    // now it holds the way into the station: the same track is not free for whoever comes from the other side
    const { at: far, block } = wayAhead(topo, {}, outside, 1, 900, [], minding).blocks[0];
    const held = seen(3, outside, { claim: far + block.length - STAND_OFF });
    expect(barred(signals.intoFromEast, [held])).toBe(3);
    expect(barred(signals.intoFromEast, [held], { [place.points.east]: 1 })).toBeNull();
    // one that has come past the signal has the block, though it holds no more than it stands on
    const past = at(place.near, 0, 10, true);
    expect(barred(signals.mainWest, [seen(4, past, { goes: false })])).toBe(4);
    expect(barred(signals.intoFromWest, [seen(4, past, { goes: false })])).toBe(4);
  });

  it('nobody onto a single line on which another comes towards the station', () => {
    // it is on its way in from the east, and past the last signal that could stop it but one
    const coming = seen(5, at(place.far, 1, 60, true));
    expect(barred(signals.mainEast, [coming])).toBe(5);
    expect(barred(signals.loopEast, [coming])).toBe(5);
    // into the station it may, for there they can pass each other
    expect(barred(signals.intoFromWest, [coming])).toBeNull();
    // one that goes away on it is in the way only until it is out of the block; there is no signal beyond, so that is the end of the line
    expect(barred(signals.mainEast, [seen(5, at(place.far, 1, 260))])).toBe(5);
  });

  it('nobody onto the last free track of a station that something comes towards', () => {
    const toLoop = { [place.points.west]: 1 };
    const waits = seen(1, at(place.main, 1, 60));
    const coming = seen(5, at(place.far, 1, 60, true));
    // a third one there, and none of the three would ever get any further
    expect(barred(signals.intoFromWest, [waits, coming], toLoop)).toBe(5);
    expect(barred(signals.intoFromWest, [waits], toLoop)).toBeNull();
    // if the one in there comes this way it does not matter, for it will leave
    const leaves = seen(1, at(place.main, 0, 200, true));
    expect(barred(signals.intoFromWest, [coming], toLoop)).toBeNull();
    expect(barred(signals.intoFromWest, [leaves, coming], toLoop)).not.toBe(5);
  });

  it('nobody that somebody keeps at red', () => {
    expect(barred(signals.mainEast, [], {}, [signals.mainEast])).toBe(0);
    expect(barred(signals.mainEast, [], {}, [signals.loopEast])).toBeNull();
  });

  it('is asked for whoever comes, going backwards too', () => {
    const facingWest = at(place.near, 1, 100); // its rear leads when it is driven east
    const present = presenceOf(topo, {}, holdOf(topo, {}, 6, facingWest, -300), facingWest, -1, true);
    // it comes towards whoever wants to go out west
    expect(barred(signals.mainWest, [present])).toBe(6);
  });
});

describe('the way round', () => {
  const taken = seen(1, at(place.main, 1, 60), { goes: false });

  it('is the other track of a station, if that is free and the whole of the train finds room on it', () => {
    const round = [{ piece: place.points.west, state: 1 }];
    expect(wayRound(topo, {}, signals.intoFromWest, 200, [taken], [])).toEqual(round);
    // from the signal at the end of it back to where the main line is 30 mm away
    expect(wayRound(topo, {}, signals.intoFromWest, 315, [taken], [])).toEqual(round);
    expect(wayRound(topo, {}, signals.intoFromWest, 330, [taken], [])).toBeNull();
  });

  it('is none if that is taken as well', () => {
    const second = seen(2, at(place.loop, 1, 210), { goes: false });
    expect(wayRound(topo, {}, signals.intoFromWest, 200, [taken, second], [])).toBeNull();
  });

  it('leads into a siding only where there is nothing else', () => {
    const track = new Track();
    const lead = track.line(pose(-600, 0), 'S280');
    const points = track.split('L', lead.end);
    const one = track.line(points.on, 'S280*2 END');
    track.line(points.off, 'S280*2 END');
    const build = (exit: boolean) => {
      const stage = new Stage(track.pieces, 1);
      stage.signal(lead, 0, 210, { home: true });
      if (exit) stage.signal(one, 1, 140);
      const view = buildTopology(stage.layout);
      const train = placeTrain(view, {}, placeOn(one, 1, 100), 200)!.train;
      return wayRound(view, {}, stage.items[0].id, 200, [presenceOf(view, {}, holdOf(view, {}, 1, train, 0), train, 1, false)], []);
    };
    // both of them end in buffers, as in a terminus
    expect(build(false)).toEqual([{ piece: points.piece.id, state: 1 }]);
    // here the line goes on past a signal, and the other track is a siding
    expect(build(true)).toBeNull();
  });
});

describe('what the signals show', () => {
  const shown = (present: ReturnType<typeof seen>[], switches: Switches = {}, held: string[] = [], cleared: string[] = []) =>
    aspectsOf(topo, switches, present.map((p) => ({ ...p, cleared })), held);

  it('is how many blocks are free, two yellows being for those of four lamps', () => {
    // from the west: the station, and the line beyond to its end
    expect(shown([])).toMatchObject({ [signals.intoFromWest]: 'caution', [signals.mainEast]: 'caution' });
    expect(shown([], {}, [signals.mainEast])).toMatchObject({ [signals.intoFromWest]: 'slow', [signals.mainEast]: 'stop' });
    expect(shown([], {}, [signals.intoFromWest])[signals.intoFromWest]).toBe('stop');
  });

  it('is red at the end of a track that the points do not lie for', () => {
    expect(shown([])).toMatchObject({ [signals.loopEast]: 'stop', [signals.loopWest]: 'stop' });
    expect(shown([], { [place.points.east]: 1 })).toMatchObject({ [signals.loopEast]: 'caution', [signals.mainEast]: 'stop' });
  });

  it('is green with everything free, and as before for a train that has been let past', () => {
    const track = new Track();
    const ring = track.line(pose(-420, -280), 'S280*3 L280*4 S280*3 L280*4');
    const stage = new Stage(track.pieces, 1);
    for (const n of [0, 4, 7, 11]) stage.signal(ring, n, 0);
    const view = buildTopology(stage.layout);
    const ids = stage.items.map(({ id }) => id);
    const list = (present: Parameters<typeof aspectsOf>[2]) => ids.map((id) => aspectsOf(view, {}, present, [])[id]);
    expect(list([])).toEqual(['clear', 'clear', 'clear', 'clear']);
    const train = placeTrain(view, {}, placeOn(ring, 2, 200), 200)!.train;
    // it stands behind the first signal and before the second
    expect(list([{ ...seen(1, train, { view }), cleared: [] }])).toEqual(['stop', 'clear', 'clear', 'caution']);
    // the second has let it past already, and stays as it is until it is there
    const going = { ...seen(1, train, { view, claim: 700 }), cleared: [ids[1]] };
    expect(list([going])).toEqual(['stop', 'clear', 'clear', 'caution']);
    expect(list([{ ...going, cleared: [] }])[1]).toBe('stop');
  });
});

describe('how far a train can go with signals about', () => {
  const coming = at(place.near, 0, 250, true);

  it('is to 10 mm before one that is red, and into the block of one that is not', () => {
    const free = wayAhead(topo, {}, coming, 1, 300, [], minding);
    const [{ at: far, block }] = free.blocks;
    expect(block.id).toBe(signals.intoFromWest);
    // the block as a whole, up to where it would stand at the next signal
    expect(free).toMatchObject({ by: null, red: null, room: expect.closeTo(far + block.length - STAND_OFF, 6) });
    expect(toHold(free, far - STAND_OFF - 1)).toBeCloseTo(far - STAND_OFF - 1, 9);
    expect(toHold(free, far)).toBeCloseTo(far + block.length - STAND_OFF, 6);

    const taken = seen(1, at(place.main, 1, 60), { goes: false });
    const stopped = wayAhead(topo, {}, coming, 1, 300, [taken.hold], { ...minding, present: [taken] });
    expect(stopped).toMatchObject({ by: 1, room: expect.closeTo(far - STAND_OFF, 6), red: { id: signals.intoFromWest }, blocks: [] });
    // without any signals it would go on up to the other train
    expect(wayAhead(topo, {}, coming, 1, 900, [taken.hold]).room).toBeGreaterThan(far + 100);
  });

  it('is past one that it cannot stop for any more, or that it may pass all the same', () => {
    const held = [signals.intoFromWest];
    const red = wayAhead(topo, {}, coming, 1, 300, [], { ...minding, held });
    expect(red).toMatchObject({ by: 0, red: { id: signals.intoFromWest } });
    expect(wayAhead(topo, {}, coming, 1, 300, [], { ...minding, held, late: red.room - 1 }).red).not.toBeNull();
    const late = wayAhead(topo, {}, coming, 1, 300, [], { ...minding, held, late: red.room + 1 });
    expect(late).toMatchObject({ by: null, red: null });
    // it still has the whole of the block then
    expect(late.blocks.map(({ block }) => block.id)).toEqual([signals.intoFromWest]);
    const may = wayAhead(topo, {}, coming, 1, 300, [], { ...minding, held, permit: signals.intoFromWest });
    expect(may).toMatchObject({ by: null, red: null, blocks: [] });
  });

  it('is to the signal too if another train is to go first, though nothing is in the block', () => {
    const asked: string[] = [];
    const first = ({ at: far, block }: { at: number; block: { id: string } }): number => {
      asked.push(`${block.id} after ${far.toFixed(0)}`);
      return 9;
    };
    expect(wayAhead(topo, {}, coming, 1, 300, [], { ...minding, first })).toMatchObject({ by: 9, red: { id: signals.intoFromWest }, blocks: [] });
    expect(asked).toEqual([`${signals.intoFromWest} after 215`]);
    // nobody is asked about a signal that is red anyway
    asked.length = 0;
    expect(wayAhead(topo, {}, coming, 1, 300, [], { ...minding, first, held: [signals.intoFromWest] }).by).toBe(0);
    expect(asked).toEqual([]);
  });
});
