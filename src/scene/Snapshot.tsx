import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';

/** A picture of the scene as it is drawn now. The title page uses it for a real crossfade. */
let waiting: ((picture: string) => void) | null = null;
let wake: (() => void) | null = null;

if (new URLSearchParams(location.search).has('debug')) {
  (globalThis as { __takeSnapshot?: () => Promise<string> }).__takeSnapshot = takeSnapshot;
}

export function takeSnapshot(): Promise<string> {
  return new Promise((resolve) => {
    waiting = resolve;
    wake?.();
  });
}

/** Captures after the ink pass has drawn the current picture, while its pixels are still there. */
export function SnapshotTaker() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    wake = () => invalidate();
    return () => {
      wake = null;
    };
  }, [invalidate]);

  useFrame(() => {
    if (!waiting) return;
    const resolve = waiting;
    waiting = null;
    let picture = '';
    try {
      picture = gl.domElement.toDataURL('image/jpeg', 0.9);
    } catch {
      // the title page falls back to showing the next scene directly
    }
    resolve(picture);
  }, 2);

  return null;
}
