import * as THREE from 'three';
import { crowdMesh, solidMesh } from './build';
import { CROWD_INK, INK, haze, wash } from './ink';
import { CROWD_SHADE, SHADE } from './sun';

/** A triangle all of which is in one spot, so that there is nothing to be seen of it. */
const speck = (): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));

/**
 * One of everything that a scene can be made of, as far as shaders are
 * concerned, and what there is of it for the light. The materials have to be
 * left as they are: with the last one of its sort a shader goes as well.
 */
export function oneOfEach(): { scenery: THREE.Group; shades: THREE.Group } {
  const bare = speck();
  const full = speck()
    .setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3))
    .setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2))
    .setAttribute('paint', new THREE.BufferAttribute(new Uint8Array(12), 4, true));
  const washes = (): THREE.Material[] => [wash('#000000'), wash('#000000', 0.5)];
  const solid = (material: THREE.Material): THREE.Mesh => solidMesh(full, material);
  const crowd = (material: THREE.Material): THREE.InstancedMesh => crowdMesh(full, material, 1);
  const smoke = crowd(haze('#000000', 1));
  smoke.setColorAt(0, new THREE.Color());
  smoke.castShadow = false;

  // three.js makes another shader for a solid that does not say which way it faces, though a wash does not ask
  const scenery = new THREE.Group().add(...[INK, ...washes()].map(solid), ...washes().map((material) => solidMesh(bare, material)), ...[CROWD_INK, ...washes()].map(crowd), smoke);
  for (const thing of scenery.children) thing.frustumCulled = false;
  return { scenery, shades: new THREE.Group().add(solid(SHADE), crowd(CROWD_SHADE)) };
}
