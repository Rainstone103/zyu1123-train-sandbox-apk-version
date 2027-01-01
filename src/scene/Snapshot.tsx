import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';

/** A picture of the scene as it is drawn now; the game and title scenes use it for static wallpapers. */
let waiting: ((picture: string) => void) | null = null;
let wake: (() => void) | null = null;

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
      picture = gl.domElement.toDataURL('image/jpeg', 0.92);
    } catch {
      // leave it empty; the caller reports that no picture was made
    }
    resolve(picture);
  }, 2);

  return null;
}
