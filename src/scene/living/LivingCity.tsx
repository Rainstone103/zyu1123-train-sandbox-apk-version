import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { usePace } from '../drawing/pacing';
import { useCrowd } from '../crowds';
import type { Placed } from '../drawing/crowd';
import { useGround } from '../terrain/useGround';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { LivingRuntime } from './runtime';
import { useLivingState } from './state';

/** The moving copies of cars, boats and people. They live only while the mod is on and the table is being run. */
function LivingLayer() {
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
    const changed = live.tick(Math.min(dt, 0.05), performance.now() / 1000);
    const moved = live.apply(crowd);
    if (changed) setPlaced(live.list());
    if (moved) invalidate();
  });

  return <primitive object={crowd.group} />;
}

/** Keeps the living-city mod away from low-end devices and from a fine picture that cannot hold 60. */
export function LivingCity() {
  const on = useTaste((s) => s.livingCity);
  const mode = useStore((s) => s.mode);
  const lowEnd = usePace((s) => s.lowEnd);
  const step = usePace((s) => s.step);
  const [suspended, setSuspended] = useState(false);
  const timing = useRef<{ last: number; gaps: number[] }>({ last: 0, gaps: [] });
  const fine = step.grade === 'fine';
  const can = on && mode === 'run' && lowEnd === false && !(fine && step.rate < 60);

  useEffect(() => {
    setSuspended(false);
    timing.current = { last: 0, gaps: [] };
  }, [step.grade, step.rate, on]);

  useFrame(() => {
    if (!can || suspended || !fine) {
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
        if (mean > 1000 / 58) setSuspended(true);
      }
    }
    timing.current.last = now;
  });

  const active = can && !suspended;
  useEffect(() => {
    useLivingState.setState({ active });
    return () => { useLivingState.setState({ active: false }); };
  }, [active]);

  return active ? <LivingLayer /> : null;
}
