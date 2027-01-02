import * as THREE from 'three';

/** Half of the logical front-view field: 240° across, ±120° from straight ahead. */
const WIDE = (2 * Math.PI) / 3;
const WIDE_COS = Math.cos(WIDE);
/** The logical front camera stands this many millimetres behind the real one. */
const WIDE_BACK = 100;

/** Left, right, bottom, top, near and far: what is behind any of them is not in the picture. And how far off something is. */
const SIDES = 6;
const DEPTH = 4 * SIDES;

const projection = new THREE.Matrix4();
const frustum = new THREE.Frustum();

/** From where a picture is taken, and how much of what is in it a pixel takes in: whatever can be drawn more or less finely goes by that. */
export class View {
  /** Another number whenever anything about it has changed. */
  stamp = 0;
  /** A plane is four numbers. The last one tells the depth. */
  private readonly planes = new Float64Array(DEPTH + 4);
  private readonly before = new Float64Array(DEPTH + 7);
  private near = 1;
  private grain = 1;
  private readonly eye = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly logicalEye = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private wide = false;

  /** Look through this camera, at a picture so many pixels high, where things as large as so many of these pixels make a difference. */
  through(camera: THREE.PerspectiveCamera, height: number, speck: number): this {
    const { planes, before } = this;
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    frustum.planes.forEach(({ normal, constant }, i) => planes.set([normal.x, normal.y, normal.z, constant], 4 * i));
    const { elements: e } = camera.matrixWorldInverse;
    planes.set([-e[2], -e[6], -e[10], -e[14]], DEPTH);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    const { elements: w } = camera.matrixWorld;
    // The camera really looks forward as it always did; only what the picture logic counts as in view is wider.
    this.forward.set(-w[8], -w[9], -w[10]);
    // The logical camera is 0.1 m behind the real one; only the logical view uses this point.
    this.logicalEye.copy(this.eye).addScaledVector(this.forward, -WIDE_BACK);
    this.back.copy(this.eye).sub(this.logicalEye);
    this.wide = camera.userData.wideView === true;
    this.near = camera.near;
    this.grain = (speck * 2) / camera.projectionMatrix.elements[5] / height;
    let same = before[DEPTH + 4] === this.near && before[DEPTH + 5] === this.grain && before[DEPTH + 6] === (this.wide ? 1 : 0);
    for (let i = 0; same && i < planes.length; i++) same = planes[i] === before[i];
    if (same) return this;
    before.set(planes);
    before[DEPTH + 4] = this.near;
    before[DEPTH + 5] = this.grain;
    before[DEPTH + 6] = this.wide ? 1 : 0;
    this.stamp++;
    return this;
  }

  /** How many millimetres of a ball make a difference, where it is nearest, or less than nothing if none of it is in the picture. */
  speckAt(x: number, y: number, z: number, radius: number): number {
    const { planes, wide, back } = this;
    for (let i = 0; i < DEPTH; i += 4) {
      // In the front window the actual sides of the lens are replaced by a 240° logical cone below.
      if (wide && (i === 0 || i === 4)) continue;
      // The whole logical frustum is 0.1 m behind the real one, not only the cone.
      const shift = wide ? planes[i] * back.x + planes[i + 1] * back.y + planes[i + 2] * back.z : 0;
      if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] + shift < -radius) return -1;
    }
    if (wide) {
      const [dx, dy, dz] = [x - this.logicalEye.x, y - this.logicalEye.y, z - this.logicalEye.z];
      const far = Math.hypot(dx, dy, dz);
      if (far > 0 && (dx * this.forward.x + dy * this.forward.y + dz * this.forward.z) / far < WIDE_COS - radius / far) return -1;
    }
    const shift = wide ? planes[DEPTH] * back.x + planes[DEPTH + 1] * back.y + planes[DEPTH + 2] * back.z : 0;
    const near = this.near + (wide ? WIDE_BACK : 0);
    return Math.max(planes[DEPTH] * x + planes[DEPTH + 1] * y + planes[DEPTH + 2] * z + planes[DEPTH + 3] + shift - radius, near) * this.grain;
  }
}

/** Things that look different from where they are seen. Before every picture they are told about it. They have to be in the scene itself, and not in something that is moved. */
export class Watched extends THREE.Group {
  constructor(readonly look: (view: View) => void) {
    super();
  }
}
