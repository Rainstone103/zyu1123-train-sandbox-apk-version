import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useStore } from '../app/store';
import { depthOf, widthOf } from '../core/board';
import { discard } from './drawing/build';
import { MAT, PAINT } from './drawing/look';
import { BOARD_THICKNESS, gridLines, sheetPlane, tableTop } from './ground';

/** What everything stands on, and the light that falls on it. */

/** Where the light comes from, seen from the middle of the table: over the left shoulder, as a draughtsman has it. */
const FROM = new THREE.Vector3(-1250, 2100, 1500);
/** How far to the side and how far up from the middle a shadow is looked for, in the plane that the light falls on squarely. */
const REACH = { across: 1900, up: 1500 };
/** The tallest houses. */
const TALL = 220;

/** The one light there is. It only decides what is hatched. Its shadows take in the whole of the table, and are less sharp on a very large one. */
export function Light() {
  const board = useStore((s) => s.layout.board);
  const light = useMemo(() => {
    const it = new THREE.DirectionalLight();
    it.castShadow = true;
    it.shadow.mapSize.set(4096, 4096);
    it.shadow.radius = 2;
    return it;
  }, []);
  useEffect(() => () => light.dispose(), [light]);

  useLayoutEffect(() => {
    const [width, depth] = [widthOf(board), depthOf(board)];
    const middle = new THREE.Vector3(board.west + width / 2, 0, -board.south - depth / 2);
    light.target.position.copy(middle);
    light.position.copy(middle).add(FROM);
    light.target.updateMatrixWorld();
    // the corners of the table as the light sees them
    const right = new THREE.Vector3(0, 1, 0).cross(FROM).normalize();
    const up = FROM.clone().cross(right).normalize();
    const reach = (axis: THREE.Vector3): number => (Math.abs(axis.x) * width + Math.abs(axis.z) * depth) / 2 + axis.y * TALL + 60;
    const [across, high] = [Math.max(REACH.across, reach(right)), Math.max(REACH.up, reach(up))];
    const { camera } = light.shadow;
    Object.assign(camera, { left: -across, right: across, top: high, bottom: -high, near: 100, far: 7000 });
    camera.updateProjectionMatrix();
    light.shadow.normalBias = 1.2 * Math.max(across / REACH.across, high / REACH.up);
  }, [board, light]);

  return (
    <>
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
}

export function Table() {
  const board = useStore((s) => s.layout.board);
  const building = useStore((s) => s.mode === 'build');
  const sheet = useMemo(() => sheetPlane(PAINT.sheet), []);
  const table = useMemo(() => tableTop(board), [board]);
  useEffect(() => () => discard(table), [table]);
  const grid = useMemo(() => gridLines(board), [board]);
  useEffect(() => () => grid.dispose(), [grid]);
  return (
    <>
      <primitive object={table} />
      <primitive object={sheet} position-y={-BOARD_THICKNESS} />
      {building && <lineSegments geometry={grid} material={MAT.grid} position-y={0.2} />}
    </>
  );
}
