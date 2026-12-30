import * as THREE from 'three';

/**
 * The one light that a scene has. It only decides what is hatched. Every scene
 * needs one just like it: with another kind of light, all the shaders would
 * have to be compiled again.
 */
export function sun(): THREE.DirectionalLight {
  const light = new THREE.DirectionalLight();
  light.castShadow = true;
  light.shadow.radius = 2;
  // Shadows are drawn anew for every picture. Left to itself, three.js keeps a
  // colour with each of their pixels that nobody ever looks at, and depths that
  // are finer than a table needs. This is less than half of that to write.
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedShortType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  light.shadow.map = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, depthTexture: depth });
  return light;
}

// a solid throws its shadow with the sides that are turned away from the light, or it would have specks of it on the others
const shade = (vertexShader: string): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'void main() {}', colorWrite: false, side: THREE.BackSide });

/** What a model looks like to the light: only how far off it is. */
export const SHADE = shade('void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }');
/** The same for models drawn many at a time. */
export const CROWD_SHADE = shade('void main() { gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }');
