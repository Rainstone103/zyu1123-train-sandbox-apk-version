import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TRACK } from '../drawing/look';
import { pins } from './pins';

const spot = new THREE.Vector3();
/** To half a pixel, or they tremble. */
const near = (v: number): number => Math.round(v * 2) / 2;

/** Keeps the point of every pin at the spot that it is about, as high as the rails are. */
export function PinMover() {
  // once the camera is where it will be
  useFrame(({ camera, size }) => {
    if (!pins.size) return;
    camera.updateMatrixWorld();
    for (const [pin, at] of pins) {
      spot.set(at.x, at.z + TRACK.railTop, -at.y).project(camera);
      const inside = Math.abs(spot.x) < 1 && Math.abs(spot.y) < 1 && Math.abs(spot.z) < 1;
      pin.style.visibility = inside ? 'visible' : 'hidden';
      if (inside) pin.style.transform = `translate(${near(((spot.x + 1) / 2) * size.width)}px, ${near(((1 - spot.y) / 2) * size.height)}px)`;
    }
  });
  return null;
}
