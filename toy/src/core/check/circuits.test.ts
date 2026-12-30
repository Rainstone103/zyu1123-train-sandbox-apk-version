import { describe, expect, it } from 'vitest';
import { type PlacedPiece, type Topology, buildTopology, portPose } from '../layout';
import { pose } from '../math';
import { sampleById } from '../samples';
import { Track } from '../samples/kit';
import { circuitsOf, lengthOf, turnsOf } from './circuits';

/** Pieces joined as it is said, wherever they lie: for the rails that makes no difference. An end is written as `piece:port`. */
function joined(defs: Record<string, string>, pairs: string): Topology {
  const pieces = new Map(Object.entries(defs).map(([id, def]): [string, PlacedPiece] => [id, { id, def, pose: pose() }]));
  const refOf = (end: string) => ({ piece: end.split(':')[0], port: Number(end.split(':')[1]) });
  const joints = new Map(pairs.split(' ').flatMap((pair) => {
    const [a, b] = pair.split('-');
    return [[a, refOf(b)], [b, refOf(a)]] as const;
  }));
  return { pieces, joints, freePorts: [], signals: [] };
}

/** Points that lead through a loop back to themselves, and a line of so many straights to their toe. */
function balloon(track: Track, at = pose()) {
  const { piece, on } = track.split('L', at, '280-30');
  const { laid } = track.line(on, 'S280*3 S140 L280-45*4 L280-15*2 S158.5*6 S18.5');
  return { points: piece, loop: laid.map((l) => l.piece.id) };
}

describe('which lines are joined', () => {
  it('keeps apart what does not touch, and what only crosses', () => {
    const track = new Track();
    const { end } = track.line(pose(), 'S140 X37-90 S140');
    expect(end.x).toBeCloseTo(317, 9);
    const crossing = track.pieces[1];
    track.line(portPose(crossing, 3), 'S70');
    track.line(pose(0, 200), 'S280*2');
    const circuits = circuitsOf(buildTopology(track));
    expect(circuits.map((circuit) => circuit.map(({ piece }) => piece.def).sort())).toEqual([['S140', 'S140', 'X37-90'], ['S70', 'X37-90'], ['S280', 'S280']]);
    expect(circuits.map(lengthOf)).toEqual([317, 107, 560].map((length) => expect.closeTo(length, 6)));
  });

  it('takes the two tracks of a double piece as two lines, and all the ways of points as one', () => {
    const track = new Track();
    track.line(pose(), 'DS280*2');
    expect(circuitsOf(buildTopology(track))).toHaveLength(2);
    const points = new Track();
    for (const def of ['PX280', 'PXL140-15', 'PLR541/280-15']) points.add(def, pose(0, points.pieces.length * 300));
    expect(circuitsOf(buildTopology(points))).toHaveLength(3);
  });
});

describe('where a line leads back into itself the wrong way round', () => {
  it('does not in a ring, nor in a figure of eight, nor with a passing track', () => {
    for (const id of ['start', 'eight', 'town', 'yard']) expect(turnsOf(buildTopology(sampleById(id)!.build().layout))).toEqual([]);
  });

  it('does in a loop at the end of a line, all of which has to be cut off', () => {
    const track = new Track();
    const { loop } = balloon(track);
    const topo = buildTopology(track);
    expect(topo.freePorts).toHaveLength(1);
    const [turn, ...more] = turnsOf(topo);
    expect(more).toEqual([]);
    expect([...turn.pieces].sort()).toEqual([...loop].sort());
    expect(turn.length).toBeCloseTo(980 + 280 * ((210 / 180) * Math.PI) + 969.5, 3);
  });

  it('does twice where there is such a loop at either end', () => {
    const track = new Track();
    const one = balloon(track);
    const { end } = track.line(portPose(one.points, 0), 'S280');
    const other = balloon(track, end);
    const topo = buildTopology(track);
    expect(topo.freePorts).toEqual([]);
    expect(turnsOf(topo).map(({ pieces }) => [...pieces].sort())).toEqual(expect.arrayContaining([[...one.loop].sort(), [...other.loop].sort()]));
  });

  it('does once in a triangle', () => {
    const track = new Track();
    let points = track.add('PY280-15', pose(), 0);
    for (let side = 0; side < 3; side++) {
      const { end } = track.line(portPose(points, 1), 'S140 L280-15*2 S140');
      if (side < 2) points = track.add('PY280-15', end, 2);
    }
    const topo = buildTopology(track);
    // nothing but the three toes
    expect(topo.freePorts).toHaveLength(3);
    const turns = turnsOf(topo);
    expect(turns).toHaveLength(1);
    expect(turns[0].pieces).toHaveLength(4);
  });

  it('does on a line across a ring, and there it has to be cut off, though that is the shortest way round', () => {
    // two points in the ring, a: and b:, whose branches meet by way of one piece, m
    const ring = { a: 'PL541-15', b: 'PL541-15', c1: 'S280', c2: 'S280', d1: 'S280', d2: 'S280', d3: 'S280', m: 'S70' };
    const topo = joined(ring, 'a:1-c1:0 c1:1-c2:0 c2:1-b:0 b:1-d1:0 d1:1-d2:0 d2:1-d3:0 d3:1-a:0 a:2-m:0 m:1-b:2');
    expect(turnsOf(topo)).toEqual([{ pieces: ['m'], length: 70 }]);
    // the same line laid the other way about joins the ring as a siding does
    const siding = joined({ ...ring, b: 'PR541-15' }, 'a:1-c1:0 c1:1-c2:0 c2:1-b:1 b:0-d1:0 d1:1-d2:0 d2:1-d3:0 d3:1-a:0 a:2-m:0 m:1-b:2');
    expect(turnsOf(siding)).toEqual([]);
  });

  it('names the points themselves if there is nothing between them', () => {
    expect(turnsOf(joined({ a: 'PL541-15', b: 'PR541-15' }, 'a:0-b:1 a:1-b:0 a:2-b:2')).map(({ pieces, length }) => [[...pieces].sort(), length])).toEqual([[['a', 'b'], 0]]);
  });
});
