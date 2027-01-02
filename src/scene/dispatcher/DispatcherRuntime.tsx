import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { sim } from '../../app/fleet';
import { useDispatcher } from '../../app/dispatcher';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { logState } from '../../app/log';
import { stationsOf } from '../../app/dispatchPlatforms';
import { running as runningMap } from '../fleet/running';

interface Progress {
  plan: unknown;
  index: number;
  arrived: boolean;
  dwell: number;
  done: boolean;
  picked: boolean;
}

const setTrain = (id: number, patch: { throttle?: number; direction?: 1 | -1 }): void => {
  useStore.setState((s) => ({ trains: s.trains.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
};

/** Drives the trains that have a dispatcher plan. GOA4: throttle and direction need no driver. */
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
    // Turning the dispatcher off hands every planned train back to the native manual controls.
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
          state = { plan, index: 0, arrived: false, dwell: 0, done: false, picked: false };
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
          if (stop.action === 'shed') {
            world.putInShed(train.id, train.spec.type);
            useStore.getState().removeTrain(train.id);
            progress.current.delete(train.id);
            continue;
          }
          if (stop.action === 'turnback') setTrain(train.id, { direction: train.direction === 1 ? -1 : 1 });
          state.index++;
          state.arrived = false;
          if (state.index >= plan.stops.length) state.done = true;
          continue;
        }
        const platform = platforms.get(stop.platformId);
        if (!platform) {
          state.index++;
          if (state.index >= plan.stops.length) state.done = true;
          continue;
        }
        // Use the nearest car, not a front end that depends on which way the train is set.
        const dist = Math.min(...run.poses.map((car) => Math.hypot(platform.x - car.body.x, platform.y - car.body.y)));
        const speed = Math.abs(moving.v);
        if (!state.picked) {
          state.picked = true;
          // Choose a heading once when the plan starts. After that, the train keeps
          // going round; it must not turn back whenever the station is behind it.
          const body = run.poses[0].body;
          const dx = platform.x - body.x;
          const dy = platform.y - body.y;
          const toward = dx * Math.cos(body.h) - dy * Math.sin(body.h);
          const wantedDirection = toward >= 0 ? 1 : -1;
          if (train.direction !== wantedDirection) setTrain(train.id, { direction: wantedDirection });
        }
        if (dist < 80 || (dist < 130 && speed < 3)) {
          setTrain(train.id, { throttle: 0 });
          state.arrived = true;
          state.dwell = Math.max(0, stop.dwell);
          continue;
        }
        const wanted = dist < 120 ? 0 : dist < 220 ? 0.18 : dist < 360 ? 0.42 : 0.85;
        if (train.throttle !== wanted) setTrain(train.id, { throttle: wanted });
      }
      invalidate();
    }, 100);
    return () => window.clearInterval(timer);
  }, [auto, invalidate]);

  return null;
}
