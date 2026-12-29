import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type * as THREE from 'three';
import { InkRenderer } from './draughtsman';
import { usePace } from './pacing';
import { Stopwatch } from './stopwatch';
import { workshop } from './workshop';

/** Draws the scene in pen and wash, as finely as the computer can do it without falling behind. `onDrawn` is called after the first picture. */
export function InkPass({ onDrawn }: { onDrawn: () => void }) {
  const get = useThree((s) => s.get);
  const gl = useThree((s) => s.gl);
  const ink = useMemo(() => new InkRenderer(), []);
  const watch = useMemo(() => new Stopwatch<number>(gl.getContext() as WebGL2RenderingContext), [gl]);
  const pace = usePace((s) => s.pace);
  const settle = usePace((s) => s.settle);

  const stage = useRef<'preparing' | 'ready' | 'drawn'>('preparing');
  const moving = useRef(false);

  useEffect(() => {
    let left = false;
    const { scene, camera, size, invalidate } = get();
    pace.fit(size.width, size.height, window.devicePixelRatio);
    settle();
    void ink.prepare(gl, scene, camera).then(() => {
      if (left) return;
      stage.current = 'ready';
      invalidate();
    });
    return () => {
      left = true;
      stage.current = 'preparing';
      ink.dispose();
    };
  }, [get, gl, ink, pace, settle]);

  // What is drawn for the graphics card once is kept nowhere else. Should the
  // card ever lose it, as it does when its driver is renewed, the page begins
  // anew: what is on the table has been put down long before.
  useEffect(() => {
    const again = (): void => location.reload();
    gl.domElement.addEventListener('webglcontextrestored', again);
    return () => gl.domElement.removeEventListener('webglcontextrestored', again);
  }, [gl]);

  // a frame callback with a priority takes over the drawing from React Three Fiber
  useFrame(({ scene, camera, controls, size, invalidate, internal }) => {
    if (stage.current === 'preparing') return;
    // there is nothing to be learnt from the time that a picture takes while models are being made for it
    const { busy } = workshop;
    // whatever moves asks for the next frame during this one
    const follows = moving.current && !busy;
    moving.current = internal.frames > 1;
    for (const [time, fineness] of watch.read()) if (!busy && fineness === pace.fineness) pace.took(time);
    pace.fit(size.width, size.height, window.devicePixelRatio);
    settle();
    // the time of the frame is the moment when the screen was ready for it, whatever has been done since then
    if (!pace.due(document.timeline.currentTime as number, follows)) return invalidate();
    const target = (controls as unknown as { target: THREE.Vector3 } | null)?.target;
    const focus = target ? camera.position.distanceTo(target) : 1500;
    watch.time(pace.fineness, () => ink.render(gl, scene, camera as THREE.PerspectiveCamera, focus, size, pace.fineness));
    if (stage.current === 'drawn') return;
    stage.current = 'drawn';
    onDrawn();
  }, 1);
  return null;
}
