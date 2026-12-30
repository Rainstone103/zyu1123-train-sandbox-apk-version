import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useStore } from '../app/store';
import { depthOf, widthOf } from '../core/board';
import { MAT, PAINT } from './drawing/look';
import { sun } from './drawing/sun';
import { BOARD_THICKNESS, gridLines, sheetPlane, tableTop } from './ground';

/** What everything stands on, and the light that falls on it. */

/** Where the light comes from, seen from the middle of the table: over the left shoulder, as a draughtsman has it. */
const FROM = new THREE.Vector3(-1250, 2100, 1500);
/** The tallest houses. */
const TALL = 220;
/** Millimetres to a pixel of the shadows, and how many pixels there are across at the most: shadows are less sharp on a very large table. */
const GRAIN = 0.93;
const FINEST = 4096;

/** The light on the table. Its shadows take in the whole of it, and no more. */
export function Light() {
  const board = useStore((s) => s.layout.board);
  const light = useMemo(sun, []);
  useEffect(() => () => light.dispose(), [light]);

  useLayoutEffect(() => {
    const [width, depth] = [widthOf(board), depthOf(board)];
    const middle = new THREE.Vector3(board.west + width / 2, 0, -board.south - depth / 2);
    const along = FROM.clone().normalize();
    const spread = (Math.abs(along.x) * width + Math.abs(along.z) * depth) / 2;
    // A directional light's shadow camera has to stand outside the whole table, or the far edge falls behind it.
    const back = Math.max(0, spread + 600 - FROM.length());
    const lightReach = FROM.length() + back;
    const far = Math.ceil(lightReach + spread + 200);
    light.target.position.copy(middle);
    light.position.copy(middle).add(FROM).addScaledVector(along, back);
    light.target.updateMatrixWorld();
    // the corners of the table as the light sees them, in the plane that it falls on squarely
    const right = new THREE.Vector3(0, 1, 0).cross(FROM).normalize();
    const up = FROM.clone().cross(right).normalize();
    const reach = (axis: THREE.Vector3): number => (Math.abs(axis.x) * width + Math.abs(axis.z) * depth) / 2 + axis.y * TALL + 60;
    const [across, high] = [reach(right), reach(up)];
    const grain = Math.max(GRAIN, (2 * across) / FINEST, (2 * high) / FINEST);
    const { camera, mapSize } = light.shadow;
    mapSize.set(Math.ceil((2 * across) / grain), Math.ceil((2 * high) / grain));
    Object.assign(camera, { left: -across, right: across, top: high, bottom: -high, near: 100, far });
    camera.updateProjectionMatrix();
    light.shadow.normalBias = (1.2 * grain) / GRAIN;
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
  useEffect(() => () => table.geometry.dispose(), [table]);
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
