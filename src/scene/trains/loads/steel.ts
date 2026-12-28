import * as THREE from 'three';
import { type Assembly, box, once } from '../../drawing/build';
import { paint } from '../../drawing/ink';

/** What is rolled in the works and travels on flat wagons. */

/** The section of a rail, standing on its foot. */
const SECTION: [z: number, y: number][] = [[-0.42, 0], [0.42, 0], [0.42, 0.12], [0.08, 0.24], [0.08, 0.78], [0.22, 0.86], [0.22, 1.1], [-0.22, 1.1], [-0.22, 0.86], [-0.08, 0.78], [-0.08, 0.24], [-0.42, 0.12]];

/** One rail, so long, with its middle at the origin. */
const rail = (length: number): THREE.BufferGeometry =>
  once(`load:rail:${length}`, () => {
    const shape = new THREE.Shape(SECTION.map(([z, y]) => new THREE.Vector2(z, y)));
    return new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateY(Math.PI / 2);
  });

/** Rails side by side in rows one above the other, with battens between them. */
export function rails(kit: Assembly, length: number, y: number, rows: number, across: number, wide: number): void {
  const steel = paint('#a57c62');
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < across; i++) kit.add(steel, rail(length).clone().translate(0, y + row * 1.5, (i / (across - 1) - 0.5) * wide));
    if (row) for (const x of [-0.42, -0.21, 0, 0.21, 0.42]) kit.add(paint('#8d8274'), box(0.9, 0.38, wide + 1.4, x * length, y + row * 1.5 - 0.2, 0));
  }
}
