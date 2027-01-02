import { useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { sim } from '../../app/fleet';
import { useDispatcher } from '../../app/dispatcher';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { logState } from '../../app/log';
import { sortOf } from '../../core/scenery';
import { running as runningMap } from '../fleet/running';

interface Progress {
  plan: unknown;
  index: number;
  arrived: boolean;
  dwell: number;
  done: boolean;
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
      const platforms = new Map<string, { x: number; y: number }>();
      for (const item of s.layout.scenery) {
        try {
          if (sortOf(item.kind) === 'platform') platforms.set(item.id, { x: item.pose.x, y: item.pose.y });
        } catch { /* scenery of an unknown kind cannot be a platform */ }
      }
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
          state = { plan, index: 0, arrived: false, dwell: 0, done: false };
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
        const body = run.poses[0].body;
        const length = run.units[0].length;
        const front = { x: body.x + Math.cos(body.h) * length / 2, y: body.y - Math.sin(body.h) * length / 2 };
        const dx = platform.x - front.x;
        const dy = platform.y - front.y;
        const dist = Math.hypot(dx, dy);
        const ahead = dx * Math.cos(body.h) - dy * Math.sin(body.h);
        const speed = Math.abs(moving.v);
        const atPlatform = dist < 58 && speed < 0.9;
        if (atPlatform || (dist < 12 && speed < 3)) {
          setTrain(train.id, { throttle: 0 });
          state.arrived = true;
          state.dwell = Math.max(0, stop.dwell);
          continue;
        }
        if (ahead < 0) {
          if (speed < 0.9) {
            setTrain(train.id, { direction: train.direction === 1 ? -1 : 1, throttle: 0 });
          } else if (train.throttle) {
            setTrain(train.id, { throttle: 0 });
          }
          continue;
        }
        const wanted = dist < 70 ? 0 : dist < 150 ? 0.18 : dist < 280 ? 0.42 : 0.85;
        if (train.throttle !== wanted) setTrain(train.id, { throttle: wanted });
      }
      invalidate();
    }, 100);
    return () => window.clearInterval(timer);
  }, [auto, invalidate]);

  return null;
}
