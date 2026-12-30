import { describe, expect, it } from 'vitest';
import { DEG, type Pose, normAngle, pose } from './math';
import { BUFFER_DEPTH, getDef } from './pieces';
import { type PlacedPiece, type Topology, buildTopology, portPose, snapPose } from './layout';
import {
  type CarSpec,
  ARRIVED,
  type Temper,
  type TrainState,
  advance,
  carPoses,
  consistLength,
  drive,
  frontPoint,
  placeTrain,
  poseOnRoute,
  trackNeeded,
  trainFits,
  turnedRound,
} from './train';
import { SAMPLES, sampleById } from './samples';
import { wayAhead } from './way';

/** Lay two-ended pieces end to end, each joined by its port 0. */
function chain(defs: string[], from: Pose = pose()): PlacedPiece[] {
  let end = from;
  return defs.map((def, i) => {
    const piece = { id: `c${i}`, def, pose: snapPose(getDef(def), 0, end) };
    end = portPose(piece, 1);
    return piece;
  });
}

const frontPose = (topo: Topology, t: TrainState): Pose => poseOnRoute(topo, t.route, t.front);
const rearPose = (topo: Topology, t: TrainState): Pose => poseOnRoute(topo, t.route, t.front - t.length);

function expectSamePose(a: Pose, b: Pose): void {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
  expect(normAngle(a.h - b.h)).toBeCloseTo(0, 6);
}

describe('running round a circle', () => {
  const circle = buildTopology({ pieces: chain(Array(8).fill('C280-45')) });
  const lap = 2 * Math.PI * 280;
  const start: TrainState = { route: [{ piece: 'c0', path: 0, dir: 1 }], front: 100, length: 60 };

  it('comes back to the same spot after one lap', () => {
    let t = start;
    for (let i = 0; i < 500; i++) t = advance(circle, {}, t, lap / 500).train;
    expectSamePose(frontPose(circle, t), frontPose(circle, start));
    expect(t.route.length).toBeLessThanOrEqual(2);
  });

  it('running backwards undoes running forwards', () => {
    let t = start;
    for (let i = 0; i < 101; i++) t = advance(circle, {}, t, 7.7).train;
    for (let i = 0; i < 101; i++) t = advance(circle, {}, t, -7.7).train;
    expectSamePose(frontPose(circle, t), frontPose(circle, start));
    expectSamePose(rearPose(circle, t), rearPose(circle, start));
  });

  it('a body rides inside the curve, across its two bogies', () => {
    const cars: CarSpec[] = [{ length: 133, insets: [20, 20] }];
    const placed = placeTrain(circle, {}, { piece: 'c3', path: 0, s: 50 }, 133);
    expect(placed).not.toBeNull();
    const [car] = carPoses(circle, placed!.train, cars, 0);
    // the circle's centre is at (0, 280); the bogies are 93 mm apart on it
    const fromCentre = (p: Pose) => Math.hypot(p.x, p.y - 280);
    expect(fromCentre(car.bogies[0])).toBeCloseTo(280, 6);
    expect(fromCentre(car.bogies[1])).toBeCloseTo(280, 6);
    const chord = 2 * 280 * Math.sin(93 / 280 / 2);
    expect(fromCentre(car.body)).toBeCloseTo(Math.sqrt(280 ** 2 - (chord / 2) ** 2), 6);
  });
});

describe('running on the first sample layout', () => {
  const { layout, trains: [{ at: trainAt }] } = SAMPLES[0].build();
  const topo = buildTopology(layout);
  const west = layout.pieces.find((p) => p.def === 'PL541-15')!;
  const east = layout.pieces.find((p) => p.def === 'PR541-15')!;
  const loop = layout.pieces.filter((p) => p.def === 'C541-15').map((p) => p.id);
  const lap = 2 * Math.PI * 280 + 2 * 1120;
  const trainLength = 545;

  /** Run a bit more than a lap in `step`-millimetre moves, obeying and recording the points. */
  function runLap(initial: Record<string, number>, step: number) {
    const switches = { ...initial };
    const thrown: Array<{ piece: string; state: number }> = [];
    const visited = new Set<string>();
    let t = placeTrain(topo, switches, trainAt, trainLength)!.train;
    let front = frontPose(topo, t);
    let rear = rearPose(topo, t);
    let worstJump = 0;
    let worstTurn = 0;
    for (let moved = 0; moved < lap * 1.15; moved += Math.abs(step)) {
      const r = advance(topo, switches, t, step);
      expect(r.blocked).toBe(false);
      for (const th of r.throws) {
        switches[th.piece] = th.state;
        thrown.push(th);
      }
      t = r.train;
      t.route.forEach((seg) => visited.add(seg.piece));
      const f = frontPose(topo, t);
      const b = rearPose(topo, t);
      worstJump = Math.max(worstJump, Math.hypot(f.x - front.x, f.y - front.y), Math.hypot(b.x - rear.x, b.y - rear.y));
      worstTurn = Math.max(worstTurn, Math.abs(normAngle(f.h - front.h)), Math.abs(normAngle(b.h - rear.h)));
      front = f;
      rear = b;
    }
    return { visited, thrown, worstJump, worstTurn, switches };
  }

  it('moves smoothly over every joint, forwards and backwards, by either route', () => {
    for (const step of [1, -1]) {
      for (const initial of [{}, { [west.id]: 1 }, { [east.id]: 1 }, { [west.id]: 1, [east.id]: 1 }]) {
        const run = runLap(initial, step);
        // 1 mm of travel, plus the 0.08 mm by which the passing loop closes
        expect(run.worstJump).toBeLessThan(1.1);
        expect(run.worstTurn).toBeLessThan(0.5 * DEG);
      }
    }
  });

  it('keeps to the main line while the points are set straight', () => {
    const run = runLap({}, 5);
    for (const id of loop) expect(run.visited.has(id)).toBe(false);
    expect(run.thrown).toEqual([]);
    expect(run.visited.size).toBe(layout.pieces.length - 4);
  });

  it('takes the loop when the facing points are set for it, and pushes the far points over on the way out', () => {
    const run = runLap({ [west.id]: 1 }, 5);
    for (const id of loop) expect(run.visited.has(id)).toBe(true);
    expect(run.thrown).toEqual([{ piece: east.id, state: 1 }]);
    expect(run.switches[east.id]).toBe(1);
  });

  it('does the same in the other direction', () => {
    const straight = runLap({}, -5);
    for (const id of loop) expect(straight.visited.has(id)).toBe(false);
    expect(straight.thrown).toEqual([]);

    const viaLoop = runLap({ [east.id]: 1 }, -5);
    for (const id of loop) expect(viaLoop.visited.has(id)).toBe(true);
    expect(viaLoop.thrown).toEqual([{ piece: west.id, state: 1 }]);
  });

  it('notices when the track under the train is taken away', () => {
    const placed = placeTrain(topo, {}, trainAt, trainLength)!;
    expect(trainFits(topo, placed.train)).toBe(true);
    const under = placed.train.route[0].piece;
    const without = buildTopology({ pieces: layout.pieces.filter((p) => p.id !== under) });
    expect(trainFits(without, placed.train)).toBe(false);
  });

  it('can be put back exactly where its front is', () => {
    let t = placeTrain(topo, {}, trainAt, trainLength)!.train;
    t = advance(topo, {}, t, -1234.5).train;
    const again = placeTrain(topo, {}, frontPoint(topo, t), trainLength)!.train;
    expectSamePose(frontPose(topo, again), frontPose(topo, t));
    expectSamePose(rearPose(topo, again), rearPose(topo, t));
  });
});

describe('a train turned round', () => {
  const { layout, trains: [{ at: trainAt }] } = SAMPLES[0].build();
  const topo = buildTopology(layout);

  it('stands on the same track with its ends changed over', () => {
    const there = advance(topo, {}, placeTrain(topo, {}, trainAt, 545)!.train, 700).train;
    const back = turnedRound(topo, there);
    expect(trainFits(topo, back)).toBe(true);
    for (const [a, b] of [[frontPose(topo, back), rearPose(topo, there)], [rearPose(topo, back), frontPose(topo, there)]]) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6);
      expect(Math.abs(normAngle(a.h - b.h))).toBeCloseTo(Math.PI, 6);
    }
    const again = turnedRound(topo, back);
    expectSamePose(frontPose(topo, again), frontPose(topo, there));
  });
});

describe('dead ends', () => {
  const topo = buildTopology({ pieces: chain(['S280', 'S280']) });

  it('stops at the end of the track and can back away', () => {
    const start = placeTrain(topo, {}, { piece: 'c0', path: 0, s: 200 }, 100)!.train;
    const ahead = advance(topo, {}, start, 1000);
    expect(ahead.blocked).toBe(true);
    expect(frontPose(topo, ahead.train).x).toBeCloseTo(560, 9);

    const behind = advance(topo, {}, ahead.train, -2000);
    expect(behind.blocked).toBe(true);
    expect(rearPose(topo, behind.train).x).toBeCloseTo(0, 9);
    expect(frontPose(topo, behind.train).x).toBeCloseTo(100, 9);
  });

  it('a train put down too near a dead end slides forward onto the track', () => {
    const placed = placeTrain(topo, {}, { piece: 'c0', path: 0, s: 10 }, 300)!;
    expect(rearPose(topo, placed.train).x).toBeCloseTo(0, 9);
    expect(frontPose(topo, placed.train).x).toBeCloseTo(300, 9);
    expect(trainFits(topo, placed.train)).toBe(true);
  });

  it('a train longer than the track cannot be placed', () => {
    expect(placeTrain(topo, {}, { piece: 'c0', path: 0, s: 10 }, 700)).toBeNull();
  });

  it('faces the other way when asked to', () => {
    const placed = placeTrain(topo, {}, { piece: 'c1', path: 0, s: 100, dir: -1 }, 120)!;
    expect(frontPose(topo, placed.train).x).toBeCloseTo(380, 9);
    expect(Math.abs(frontPose(topo, placed.train).h)).toBeCloseTo(Math.PI, 9);
    expect(rearPose(topo, placed.train).x).toBeCloseTo(500, 9);
  });
});

describe('a crossing on the level', () => {
  const { layout, trains: [{ at: trainAt }] } = sampleById('eight')!.build();
  const topo = buildTopology(layout);
  const crossing = layout.pieces.find((p) => p.def === 'X37-90')!;
  const lap = layout.pieces.flatMap((p) => getDef(p.def).paths).reduce((sum, path) => sum + path.len, 0);

  it('is run straight over, twice in a lap, once on each of its tracks', () => {
    for (const step of [3, -3]) {
      let t = placeTrain(topo, {}, trainAt, 280)!.train;
      const crossed: number[] = [];
      let last = frontPose(topo, t);
      let worstTurn = 0;
      for (let moved = 0; moved < lap; moved += Math.abs(step)) {
        const r = advance(topo, {}, t, step);
        expect(r.blocked).toBe(false);
        expect(r.throws).toEqual([]);
        t = r.train;
        const lead = t.route[t.route.length - 1];
        if (lead.piece === crossing.id && crossed[crossed.length - 1] !== lead.path) crossed.push(lead.path);
        const now = frontPose(topo, t);
        worstTurn = Math.max(worstTurn, Math.abs(normAngle(now.h - last.h)));
        last = now;
      }
      expect([...crossed].sort()).toEqual([0, 1]);
      // 3 mm along a 317 mm curve is 0.54 degrees, and going straight over is none
      expect(worstTurn).toBeLessThan(0.6 * DEG);
    }
  });
});

describe('a buffer stop', () => {
  const line = chain(['S280', 'S280']);
  const stop: PlacedPiece = { id: 'end', def: 'E70', pose: snapPose(getDef('E70'), 0, portPose(line[1], 1)) };
  const topo = buildTopology({ pieces: [...line, stop] });

  it('leaves no open end behind it', () => {
    expect(topo.freePorts.map((f) => f.ref.piece)).toEqual(['c0']);
  });

  it('stops a train at the face of its buffers, and lets it back out', () => {
    const start = placeTrain(topo, {}, { piece: 'c1', path: 0, s: 100 }, 200)!.train;
    const ahead = advance(topo, {}, start, 1000);
    expect(ahead.blocked).toBe(true);
    expect(frontPose(topo, ahead.train).x).toBeCloseTo(560 + 70 - BUFFER_DEPTH, 9);
    expect(trainFits(topo, ahead.train)).toBe(true);
    const back = advance(topo, {}, ahead.train, -100);
    expect(back.blocked).toBe(false);
    expect(frontPose(topo, back.train).x).toBeCloseTo(460 + 70 - BUFFER_DEPTH, 9);
  });

  it('a train can be put down against it, facing either way', () => {
    const out = placeTrain(topo, {}, { piece: 'end', path: 0, s: 5, dir: -1 }, 200)!;
    expect(rearPose(topo, out.train).x).toBeCloseTo(560 + 70 - BUFFER_DEPTH, 9);
    expect(Math.abs(frontPose(topo, out.train).h)).toBeCloseTo(Math.PI, 9);
  });
});

describe('a consist on straight track', () => {
  const topo = buildTopology({ pieces: chain(['S280', 'S280', 'S280']) });
  const cars: CarSpec[] = [
    { length: 133, insets: [20, 20] },
    { length: 133, insets: [20, 20] },
  ];

  it('lines the cars up behind the front, each body centred between its bogies', () => {
    const length = consistLength(cars, 3);
    expect(length).toBe(269);
    const train = placeTrain(topo, {}, { piece: 'c2', path: 0, s: 100 }, length)!.train;
    const [first, second] = carPoses(topo, train, cars, 3);
    expect(first.bogies[0].x).toBeCloseTo(640, 9);
    expect(first.bogies[1].x).toBeCloseTo(547, 9);
    expect(first.body.x).toBeCloseTo(593.5, 9);
    expect(first.body.h).toBeCloseTo(0, 9);
    expect(second.bogies[0].x).toBeCloseTo(504, 9);
    expect(second.body.x).toBeCloseTo(457.5, 9);
  });

  it('keeps the middle of a car in the middle, wherever its bogies are, and minds its own gaps', () => {
    const odd: CarSpec[] = [
      { length: 170, insets: [38, 23], gap: 5 },
      { length: 133, insets: [20, 20] },
    ];
    const length = consistLength(odd, 3);
    expect(length).toBe(308);
    const train = placeTrain(topo, {}, { piece: 'c2', path: 0, s: 100 }, length)!.train;
    const [first, second] = carPoses(topo, train, odd, 3);
    expect(first.bogies[0].x).toBeCloseTo(622, 9);
    expect(first.bogies[1].x).toBeCloseTo(513, 9);
    expect(first.body.x).toBeCloseTo(575, 9);
    expect(second.body.x).toBeCloseTo(660 - 170 - 5 - 66.5, 9);
    // pushed together by a millimetre
    expect(carPoses(topo, train, odd, 3, [0, 1])[1].body.x).toBeCloseTo(660 - 170 - 5 - 66.5 + 1, 9);
  });
});

describe('driving', () => {
  const temper = { pull: 50, brake: 90, ease: 0.6 };
  /** The speed after every step until it is as wanted, for at most a minute. */
  const run = (from: number, target: number, dt = 1 / 60): number[] => {
    const speeds = [from];
    for (let v = from, a = 0; v !== target && speeds.length * dt < 60; ) {
      ({ v, a } = drive(v, a, target, dt, temper));
      speeds.push(v);
    }
    return speeds;
  };

  it('moves off gently, pulls hard, and eases into the speed asked for', () => {
    const speeds = run(0, 200);
    expect(speeds.at(-1)).toBe(200);
    expect(Math.max(...speeds)).toBe(200);
    const gain = speeds.slice(1).map((v, i) => (v - speeds[i]) * 60);
    expect(gain[3]).toBeLessThan(10);
    expect(Math.max(...gain)).toBeCloseTo(50, 6);
    expect(gain.at(-6)).toBeLessThan(15);
    // four seconds at full pull, and a little for letting it build up and die away
    expect(speeds.length / 60).toBeGreaterThan(4);
    expect(speeds.length / 60).toBeLessThan(5);
  });

  it('brakes harder than it pulls, and stops without rolling back', () => {
    const speeds = run(200, 0);
    expect(speeds.at(-1)).toBe(0);
    expect(Math.min(...speeds)).toBe(0);
    expect(speeds.length / 60).toBeLessThan(3.2);
  });

  it('is as it was if no time has passed', () => {
    for (const [v, a, target] of [[200, 0, 200], [120, 30, 200], [0, 0, 0], [0, 0, 200]]) expect(drive(v, a, target, 0, temper)).toEqual({ v, a });
  });

  it('does not roll back when it sets off again', () => {
    let [v, a] = [120, 0];
    while (v) ({ v, a } = drive(v, a, 0, 1 / 60, temper));
    for (let i = 0; i < 60; i++) {
      ({ v, a } = drive(v, a, 200, 1 / 60, temper));
      expect(v).toBeGreaterThan(0);
    }
  });

  it('comes to a stand before it goes the other way', () => {
    const speeds = run(120, -60);
    expect(speeds).toContain(0);
    expect(speeds.at(-1)).toBe(-60);
  });

  it('stops short of the end of the track by itself, however often it is drawn', () => {
    const line = buildTopology({ pieces: chain(Array(12).fill('S280')) });
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      for (const top of [80, 220, 520]) {
        const own: Temper = { pull: top / 4, brake: top / 2.4, ease: 0.6 };
        let t = placeTrain(line, {}, { piece: 'c1', path: 0, s: 0 }, 250)!.train;
        let [v, a, fastest] = [0, 0, 0];
        for (let time = 0; time < 90; time += dt) {
          const { room } = wayAhead(line, {}, t, 1, 4000);
          ({ v, a } = drive(v, a, top, dt, own, room));
          const moved = advance(line, {}, t, v * dt);
          expect(moved.blocked).toBe(false);
          t = moved.train;
          fastest = Math.max(fastest, v);
        }
        expect(v).toBe(0);
        expect(wayAhead(line, {}, t, 1, 4000).room).toBeLessThan(ARRIVED);
        expect(fastest).toBeGreaterThan(top * 0.8);
      }
    }
  });
});

describe('the track a train needs', () => {
  const temper: Temper = { pull: 50, brake: 90, ease: 0.6 };

  it('is enough to keep its speed, and no more', () => {
    for (const v of [40, 120, 300]) {
      const need = trackNeeded(v, 0, temper);
      expect(drive(v, 0, 400, 1 / 60, temper, need * 1.02).v).toBeGreaterThan(v);
      expect(drive(v, 0, 400, 1 / 60, temper, need * 0.98).v).toBeLessThan(v);
      expect(trackNeeded(v, 0, temper, true)).toBeGreaterThan(need);
      // one that pulls takes a while to let go of that
      expect(trackNeeded(v, 50, temper)).toBeGreaterThan(need + v * 0.6);
    }
    expect(trackNeeded(0, 0, temper)).toBe(0);
  });

  it('is never more than it had when it set off, however short a way it is given', () => {
    for (const own of [temper, { pull: 87, brake: 145, ease: 0.8 }, { pull: 29, brake: 57, ease: 1 }]) {
      for (const way of [5, 20, 60, 140, 400, 1200]) {
        for (const dt of [1 / 30, 1 / 120]) {
          let [v, a, gone, hardest] = [0, 0, 0, 0];
          for (let time = 0; time < 60 && way - gone >= ARRIVED; time += dt) {
            const before = v;
            ({ v, a } = drive(v, a, 500, dt, own, way - gone));
            hardest = Math.max(hardest, (before - v) / dt);
            gone += v * dt;
          }
          expect(gone, `${way} mm`).toBeLessThan(way + 0.05);
          expect(gone, `${way} mm`).toBeGreaterThan(way - 1);
          expect(hardest, `${way} mm`).toBeLessThan(own.brake * 1.3);
        }
      }
    }
  });
});

describe('looking ahead', () => {
  it('measures the track beyond either end of the train', () => {
    const line = buildTopology({ pieces: chain(['S280', 'S140', 'S280']) });
    const { train } = placeTrain(line, {}, { piece: 'c1', path: 0, s: 40 }, 100)!;
    expect(wayAhead(line, {}, train, 1, 9999).room).toBeCloseTo(100 + 280, 6);
    expect(wayAhead(line, {}, train, -1, 9999).room).toBeCloseTo(280 + 40 - 100, 6);
    expect(wayAhead(line, {}, train, 1, 150).room).toBeCloseTo(150, 6);
  });

  it('never comes to an end on a circle', () => {
    const circle = buildTopology({ pieces: chain(Array(8).fill('C280-45')) });
    const { train } = placeTrain(circle, {}, { piece: 'c0', path: 0, s: 40 }, 100)!;
    expect(wayAhead(circle, {}, train, 1, 5000).room).toBeCloseTo(5000, 6);
    expect(wayAhead(circle, {}, train, -1, 5000).room).toBeCloseTo(5000, 6);
  });

  it('goes the way the points are set', () => {
    const { layout } = sampleById('branch')!.build();
    const topo = buildTopology(layout);
    const points = layout.pieces.find((p) => getDef(p.def).states)!;
    const train: TrainState = { route: [{ piece: points.id, path: 0, dir: 1 }], front: 1, length: 1 };
    const both = [0, 1].map((state) => wayAhead(topo, { [points.id]: state }, train, -1, 3000).room);
    expect(both.every((room) => room > 0)).toBe(true);
  });
});
