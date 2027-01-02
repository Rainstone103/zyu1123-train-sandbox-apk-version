import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { sim, trainLength } from '../../app/fleet';
import { useDispatcher } from '../../app/dispatcher';
import { routeTo } from '../../app/dispatchRoute';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { logState } from '../../app/log';
import { stationsOf } from '../../app/dispatchPlatforms';
import { nearestTrackPoint } from '../../core/layout';
import { compose } from '../../core/math';
import { pathPoseAt } from '../../core/path';
import { getDef } from '../../core/pieces';
import { running as runningMap } from '../fleet/running';

interface MovingTarget {
  x: number;
  y: number;
  piece: string;
  path: number;
}

interface Progress {
  plan: unknown;
  index: number;
  arrived: boolean;
  dwell: number;
  done: boolean;
  inbound: MovingTarget | null;
}

const setTrain = (id: number, patch: { throttle?: number; direction?: 1 | -1 }): void => {
  useStore.setState((s) => ({ trains: s.trains.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
};

/** Where the train's leading end is, going the way it is set. */
function leadingSeg(route: { piece: string; path: number; dir: 1 | -1 }[], direction: 1 | -1) {
  const seg = direction > 0 ? route[route.length - 1] : route[0];
  return { ...seg, dir: (direction > 0 ? seg.dir : -seg.dir) as 1 | -1 };
}

/** A free dead-end track (or an engine-shed stall) that can hold this train. */
function findStorage(
  s: ReturnType<typeof useStore.getState>,
  id: number,
  spec: Parameters<typeof trainLength>[0],
): MovingTarget | null {
  const otherRoutes = new Set<string>();
  for (const other of s.trains) {
    if (other.id === id) continue;
    const at = sim.get(other.id)?.at;
    if (!at) continue;
    for (const seg of at.route) otherRoutes.add(`${seg.piece}:${seg.path}`);
  }
  const body = runningMap.get(id)?.poses[0]?.body;
  const length = trainLength(spec);
  const found: (MovingTarget & { d: number })[] = [];
  for (const piece of s.topo.pieces.values()) {
    const def = getDef(piece.def);
    if (def.kind !== 'stop') continue;
    def.paths.forEach((track, path) => {
      if (track.len < length + 6 || otherRoutes.has(`${piece.id}:${path}`)) return;
      const pose = compose(piece.pose, pathPoseAt(track, Math.max(0, track.len - length / 2)));
      found.push({
        piece: piece.id,
        path,
        x: pose.x,
        y: pose.y,
        d: body ? Math.hypot(pose.x - body.x, pose.y - body.y) : 0,
      });
    });
  }
  found.sort((a, b) => a.d - b.d);
  const best = found[0];
  return best ? { piece: best.piece, path: best.path, x: best.x, y: best.y } : null;
}

/** Drives the trains that have a dispatcher plan. GOA4: throttle, direction, points and turntables need no driver. */
export function DispatcherRuntime() {
  const on = useTaste((s) => s.dispatcher);
  const mode = useStore((s) => s.mode);
  const running = useDispatcher((s) => s.running);
  const invalidate = useThree((s) => s.invalidate);
  const progress = useRef(new Map<number, Progress>());
  const auto = on && mode === 'run' && running;

  useEffect(() => {
    logState('INFO', auto ? '调度员:自动运行' : '调度员:手动(GOA2)');
    if (auto) return;
    const plans = useDispatcher.getState().plans;
    const s = useStore.getState();
    for (const train of s.trains) if (plans[train.id] && train.throttle) setTrain(train.id, { throttle: 0 });
    progress.current.clear();
  }, [auto]);

  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => {
      const s = useStore.getState();
      const world = useDispatcher.getState();
      const platforms = new Map(stationsOf(s.layout.scenery).map((one) => [one.id, { x: one.x, y: one.y }]));
      for (const train of s.trains) {
        const plan = world.plans[train.id];
        if (!plan?.stops.length) {
          progress.current.delete(train.id);
          continue;
        }
        const run = runningMap.get(train.id);
        const moving = sim.get(train.id);
        if (!run || !moving) continue;
        let state = progress.current.get(train.id);
        if (!state || state.plan !== plan) {
          state = { plan, index: 0, arrived: false, dwell: 0, done: false, inbound: null };
          progress.current.set(train.id, state);
        }
        if (state.done) {
          if (train.throttle) setTrain(train.id, { throttle: 0 });
          continue;
        }
        const stop = plan.stops[state.index];
        if (!stop) {
          state.done = true;
          continue;
        }
        if (state.arrived) {
          if (train.throttle) setTrain(train.id, { throttle: 0 });
          state.dwell -= 0.1;
          if (state.dwell > 0) continue;
          if (stop.action === 'shed' && !state.inbound) {
            const storage = findStorage(s, train.id, train.spec);
            if (storage) {
              state.inbound = storage;
              state.arrived = false;
              state.dwell = 0;
              continue;
            }
            state.done = true;
            continue;
          }
          if (stop.action === 'turnback') setTrain(train.id, { direction: train.direction === 1 ? -1 : 1 });
          state.index++;
          state.arrived = false;
          if (state.index >= plan.stops.length) state.done = true;
          continue;
        }

        let target: MovingTarget | null = state.inbound;
        if (!target) {
          const platform = platforms.get(stop.platformId);
          if (!platform) {
            state.index++;
            if (state.index >= plan.stops.length) state.done = true;
            continue;
          }
          const under = nearestTrackPoint(s.topo.pieces.values(), platform.x, platform.y, 120);
          target = under
            ? { piece: under.piece, path: under.path, x: platform.x, y: platform.y }
            : null;
        }
        if (!target) {
          state.index++;
          if (state.index >= plan.stops.length) state.done = true;
          continue;
        }

        // Throw the points and turn the turntable for the way to the target.
        const route = moving.at.route;
        const start = leadingSeg(route, train.direction);
        let throws = routeTo(s.topo, start, { piece: target.piece, path: target.path });
        if (!throws && Math.abs(moving.v) < 0.5) {
          // A dead-end line may need the train to set off the other way; only then turn it round once.
          const reverse = leadingSeg(route, train.direction === 1 ? -1 : 1);
          const other = routeTo(s.topo, reverse, { piece: target.piece, path: target.path });
          if (other) {
            setTrain(train.id, { direction: train.direction === 1 ? -1 : 1 });
            throws = other;
          }
        }
        if (throws?.length) {
          const switches = { ...s.switches };
          let changed = false;
          for (const one of throws) {
            if (switches[one.piece] === one.state) continue;
            switches[one.piece] = one.state;
            changed = true;
          }
          if (changed) useStore.setState({ switches });
        }

        // Use the nearest car, not a front end that depends on which way the train is set.
        const dist = Math.min(...run.poses.map((car) => Math.hypot(target.x - car.body.x, target.y - car.body.y)));
        const speed = Math.abs(moving.v);
        const atStation = state.inbound === null;
        const radius = atStation ? 80 : 55;
        if (dist < radius || (dist < radius + 50 && speed < 3)) {
          setTrain(train.id, { throttle: 0 });
          state.arrived = true;
          if (state.inbound) state.done = true;
          else state.dwell = Math.max(0, stop.dwell);
          continue;
        }
        const wanted = dist < radius + 40 ? 0 : dist < radius + 140 ? 0.18 : dist < radius + 280 ? 0.42 : 0.85;
        if (train.throttle !== wanted) setTrain(train.id, { throttle: wanted });
      }
      invalidate();
    }, 100);
    return () => window.clearInterval(timer);
  }, [auto, invalidate]);

  return null;
}
