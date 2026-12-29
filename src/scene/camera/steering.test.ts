import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD } from '../../core/board';
import { type Course, Helm, steerOver, steerRound } from './steering';

const plain = { ctrlKey: false, metaKey: false, altKey: false };
const holding = (...codes: string[]): Helm => {
  const helm = new Helm();
  for (const code of codes) helm.press({ ...plain, code });
  return helm;
};
const going = (course: Partial<Course>): Course => ({ ahead: 0, aside: 0, round: 0, ...course });

/** What a helm says after so many frames. */
function after(helm: Helm, frames: number): Course | null {
  let course: Course | null = null;
  for (let i = 0; i < frames; i++) course = helm.step(1 / 60);
  return course && { ...course };
}

describe('the keys that move the camera', () => {
  it('gathers way while a key is held, and comes to rest once it is let go', () => {
    const helm = holding('KeyW');
    expect(after(helm, 1)!.ahead).toBeLessThan(0.3);
    expect(after(helm, 40)!.ahead).toBeCloseTo(1, 2);
    helm.release({ code: 'KeyW' });
    expect(after(helm, 3)!.ahead).toBeGreaterThan(0.3);
    expect(after(helm, 40)).toBeNull();
  });

  it('goes no faster on the slant than straight on', () => {
    const { ahead, aside } = after(holding('KeyW', 'KeyD'), 60)!;
    expect(Math.hypot(ahead, aside)).toBeCloseTo(1, 2);
    expect(ahead).toBeCloseTo(aside, 6);
  });

  it('stands if two keys are held that are against each other', () => {
    expect(after(holding('KeyA', 'KeyD'), 5)).toBeNull();
  });

  it('leaves the keys alone that are pressed with Ctrl, and every other one', () => {
    const helm = holding('KeyD');
    expect(helm.press({ ...plain, code: 'KeyS', ctrlKey: true })).toBe(false);
    expect(helm.press({ ...plain, code: 'KeyR' })).toBe(false);
    expect(after(helm, 5)).toBeNull();
  });
});

describe('the camera over the table', () => {
  const away = new THREE.Vector3(0, 2500, 2780);
  const stand = (x = 0, z = 0, turned = 0) => {
    const target = new THREE.Vector3(x, 0, z);
    return { target, camera: away.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), turned).add(target) };
  };

  it('goes forwards the way that it looks, and to the side at right angles to that', () => {
    for (const turned of [0, 0.7, -2]) {
      const { camera, target } = stand(0, 0, turned);
      steerOver(camera, target, going({ ahead: 1 }), 0.1, BOARD, 1000);
      // turned by nothing it looks to the north, which is the other way from z
      expect(target.x).toBeCloseTo(-Math.sin(turned) * 95, 6);
      expect(target.z).toBeCloseTo(-Math.cos(turned) * 95, 6);
      const forth = target.clone();
      steerOver(camera, target, going({ aside: 1 }), 0.1, BOARD, 1000);
      const side = target.clone().sub(forth);
      expect(side.dot(forth)).toBeCloseTo(0, 6);
      expect(forth.cross(side).y).toBeLessThan(0); // to the right
      expect(camera.clone().sub(target).distanceTo(stand(0, 0, turned).camera)).toBeLessThan(1e-6);
    }
  });

  it('does the same from right above', () => {
    const target = new THREE.Vector3();
    const camera = new THREE.Vector3(0, 5500, 0.0055);
    steerOver(camera, target, going({ ahead: 1 }), 0.1, BOARD, 1000);
    expect(target.z).toBeCloseTo(-95, 6);
  });

  it('stops a little beyond the edge of the table, and comes back from further out', () => {
    const { camera, target } = stand(BOARD.east + 150);
    for (let i = 0; i < 50; i++) steerOver(camera, target, going({ aside: 1 }), 0.05, BOARD, 1000);
    expect(target.x).toBeCloseTo(BOARD.east + 200, 6);
    const lost = stand(BOARD.east + 900);
    steerOver(lost.camera, lost.target, going({ aside: 1 }), 0.1, BOARD, 1000);
    expect(lost.target.x).toBeCloseTo(BOARD.east + 900, 6);
    steerOver(lost.camera, lost.target, going({ aside: -1 }), 0.1, BOARD, 1000);
    expect(lost.target.x).toBeCloseTo(BOARD.east + 805, 6);
  });

  it('turns to the right round what it looks at, no nearer and no lower', () => {
    const { camera, target } = stand(100, 50);
    steerOver(camera, target, going({ round: 1 }), 0.5, BOARD, 1000);
    expect(target.toArray()).toEqual([100, 0, 50]);
    expect(camera.distanceTo(target)).toBeCloseTo(away.length(), 6);
    expect(camera.y).toBeCloseTo(away.y, 6);
    // it looked to the north, and looks a little to the east now
    expect(target.x - camera.x).toBeGreaterThan(0);
  });

  it('goes round a train, and nearer to it as far as that is allowed', () => {
    const { camera, target } = stand();
    steerRound(camera, target, going({ aside: 1 }), 0.1, 120, 9000);
    expect(camera.x).toBeGreaterThan(0);
    expect(camera.distanceTo(target)).toBeCloseTo(away.length(), 6);
    for (let i = 0; i < 200; i++) steerRound(camera, target, going({ ahead: 1 }), 0.05, 120, 9000);
    expect(camera.distanceTo(target)).toBeCloseTo(120, 6);
  });
});
