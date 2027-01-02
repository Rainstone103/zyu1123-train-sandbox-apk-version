import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { usePace } from '../drawing/pacing';
import { useCrowd } from '../crowds';
import type { Placed } from '../drawing/crowd';
import { useGround } from '../terrain/useGround';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { LivingRuntime } from './runtime';
import { LIVING_LEVELS, type LivingFlags, useLivingState } from './state';
import { logState } from '../../app/log';

/** The moving copies of cars, boats and people. They live only while the mod is on and the table is being run. */
function LivingLayer({ moving }: { moving: LivingFlags }) {
  const layout = useStore((s) => s.layout);
  const ground = useGround();
  const invalidate = useThree((s) => s.invalidate);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const runtime = useRef<LivingRuntime | null>(null);
  const crowd = useCrowd(placed);

  useEffect(() => {
    const live = new LivingRuntime(layout, ground);
    runtime.current = live;
    setPlaced(live.list());
    return () => { runtime.current = null; };
  }, [layout, ground]);

  useFrame((_, dt) => {
    const live = runtime.current;
    if (!live) return;
    const { advanced, changed } = live.tick(Math.min(dt, 0.1), moving);
    if (changed) setPlaced(live.list());
    if (advanced) live.apply(crowd, moving);
    if (moving.vehicle || moving.boat || moving.person) invalidate();
  });

  return <primitive object={crowd.group} />;
}

/** Keeps the living-city mod away from low-end devices and from a fine picture that cannot hold 60. */
export function LivingCity() {
  const on = useTaste((s) => s.livingCity);
  const mode = useStore((s) => s.mode);
  const lowEnd = usePace((s) => s.lowEnd);
  const step = usePace((s) => s.step);
  const [paused, setPaused] = useState(0);
  const timing = useRef<{ last: number; gaps: number[] }>({ last: 0, gaps: [] });
  const fine = step.grade === 'fine';
  const base = on && mode === 'run' && lowEnd === false;
  const slowQuality = fine && step.rate < 60;
  const level = base && !slowQuality ? (fine ? paused : 0) : 3;
  const moving = base ? LIVING_LEVELS[level] ?? LIVING_LEVELS[3] : LIVING_LEVELS[3];
  const shown = base ? LIVING_LEVELS[0] : LIVING_LEVELS[3];
  const status = !on ? '活城市:关闭' : mode !== 'run' ? '活城市:仅运转' : lowEnd !== false ? '活城市:低端机关闭' : slowQuality ? '活城市:质量降帧暂停' : fine && paused >= 3 ? '活城市:全部暂停' : paused === 0 ? '活城市:全部运行' : paused === 1 ? '活城市:行人暂停' : '活城市:船暂停';

  useEffect(() => {
    logState('INFO', status);
  }, [status]);

  useEffect(() => {
    setPaused(0);
    timing.current = { last: 0, gaps: [] };
  }, [step.grade, step.rate, on, mode, lowEnd]);

  useFrame(() => {
    if (!base || slowQuality || !fine || paused >= 3) {
      timing.current = { last: 0, gaps: [] };
      return;
    }
    const now = performance.now();
    const { last, gaps } = timing.current;
    if (last) {
      const gap = now - last;
      if (gap > 0 && gap < 200) gaps.push(gap);
      if (gaps.length >= 45) {
        const mean = gaps.reduce((sum, one) => sum + one, 0) / gaps.length;
        gaps.length = 0;
        // Fine quality: people sleep first, then boats, and the cars are the last to go.
        if (mean > 1000 / 58) setPaused((old) => Math.min(3, old + 1));
      }
    }
    timing.current.last = now;
  });

  useEffect(() => {
    useLivingState.setState({ shown, moving });
    return () => { useLivingState.setState({ shown: LIVING_LEVELS[3], moving: LIVING_LEVELS[3] }); };
  }, [shown, moving]);

  return base ? <LivingLayer moving={moving} /> : null;
}
