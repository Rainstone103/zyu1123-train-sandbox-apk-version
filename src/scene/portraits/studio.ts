import * as THREE from 'three';
import { frameUp } from '../camera/framing';
import { InkRenderer } from '../drawing/draughtsman';
import { PAINT } from '../drawing/look';
import { sun } from '../drawing/sun';
import { sheetPlane } from '../ground';
import { type Shot, album } from './album';

/** Where the pictures in the album are taken: a sheet of paper, a light, and a camera. */

const LENS = 18;
/** Pixels of a picture to each CSS pixel of it, along a side. */
const FINENESS = 2;
/** What a picture leaves free along its left, upper, right and lower edge. */
const EDGE = [6, 5, 4, 7] as const;

export class Studio {
  private readonly scene = new THREE.Scene();
  private readonly light = lamp();
  private readonly ink = new InkRenderer();
  private readonly plate = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private readonly camera = new THREE.PerspectiveCamera(LENS, 1, 40, 60000);
  private job: Generator<void> | null = null;

  /** `call` is what to do when there is work: see to it that `work` is called. */
  constructor(call: () => void) {
    this.scene.add(sheetPlane(PAINT.sheet), this.light, this.light.target);
    album.onRing(call);
  }

  /** Do a little of what there is to do, and say whether there is more. */
  work(gl: THREE.WebGLRenderer): boolean {
    if (!this.job) {
      const next = album.next();
      this.job = next && this.take(gl, ...next);
    }
    if (this.job?.next().done) this.job = null;
    return !!this.job || album.waiting;
  }

  dispose(): void {
    album.onRing(null);
    this.ink.dispose();
    this.plate.dispose();
  }

  private *take(gl: THREE.WebGLRenderer, name: string, { size, sit }: Shot): Generator<void> {
    const { model, corners, from, clear } = yield* sit();
    const [width, height] = size;
    const [left, top, right, bottom] = EDGE;
    const { from: stand, at } = frameUp(corners, from, LENS, width, height, [{ left, top, right: width - right, bottom: height - bottom }], 20);
    const distance = stand.distanceTo(at);
    this.camera.aspect = width / height;
    this.camera.near = Math.min(40, distance / 4);
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(stand);
    this.camera.lookAt(at);
    this.light.position.set(at.x - 1400, 2100, at.z + 1500);
    this.light.target.position.set(at.x, 0, at.z);
    this.scene.add(model);

    this.plate.setSize(width * FINENESS, height * FINENESS);
    this.ink.render(gl, this.scene, this.camera, distance, { width, height }, FINENESS, this.plate);
    this.scene.remove(model);
    clear();
    develop(gl, this.plate, (picture) => album.add(name, URL.createObjectURL(picture)));
  }
}

/** Makes a picture out of what has been drawn on a plate. Nobody waits for it: the plate can be used again right away. */
async function develop(gl: THREE.WebGLRenderer, plate: THREE.WebGLRenderTarget, done: (picture: Blob) => void): Promise<void> {
  const { width, height } = plate;
  const pixels = new Uint8Array(width * height * 4);
  await gl.readRenderTargetPixelsAsync(plate, 0, 0, width, height, pixels);
  // the graphics card counts its rows from the bottom
  const image = new ImageData(width, height);
  for (let y = 0; y < height; y++) image.data.set(pixels.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  canvas.toBlob((blob) => blob && done(blob));
}

function lamp(): THREE.DirectionalLight {
  const light = sun();
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.8;
  Object.assign(light.shadow.camera, { left: -420, right: 420, top: 300, bottom: -300, near: 200, far: 6000 });
  return light;
}
