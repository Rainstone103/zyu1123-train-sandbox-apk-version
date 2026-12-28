import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type * as THREE from 'three';
import { InkRenderer } from './ink';

/** Draws the scene in pen and wash. */
export function InkPass() {
  const ink = useMemo(() => new InkRenderer(), []);
  useEffect(() => () => ink.dispose(), [ink]);

  // a frame callback with a priority takes over the drawing from React Three Fiber
  useFrame(({ gl, scene, camera, controls }) => {
    const target = (controls as unknown as { target: THREE.Vector3 } | null)?.target;
    const focus = target ? camera.position.distanceTo(target) : 1500;
    ink.render(gl, scene, camera as THREE.PerspectiveCamera, focus);
  }, 1);
  return null;
}
