import * as THREE from 'three';
import { frameUp } from '../camera/framing';
import { InkRenderer } from '../drawing/ink';
import { PAINT } from '../drawing/look';
import { sheetPlane } from '../ground';
import { type Shot, album } from './album';

/** Where the pictures in the album are taken: a sheet of paper, a light, and a camera. */

const LENS = 18;
/** What a picture leaves free along its left, upper, right and lower edge. */
const EDGE = [6, 5, 4, 7] as const;

export class Studio {
  private readonly scene = new THREE.Scene();
  private readonly light = lamp();
  private readonly ink = new InkRenderer();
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

    // On to a corner of the canvas, and off again before the table is drawn over it.
    this.ink.render(gl, this.scene, this.camera, distance, size);
    this.scene.remove(model);
    clear();

    const picture = document.createElement('canvas');
    const ratio = gl.getPixelRatio();
    picture.width = Math.round(width * ratio);
    picture.height = Math.round(height * ratio);
    const source = gl.domElement;
    picture
      .getContext('2d')
      ?.drawImage(source, 0, source.height - picture.height, picture.width, picture.height, 0, 0, picture.width, picture.height);
    picture.toBlob((blob) => blob && album.add(name, URL.createObjectURL(blob)));
  }
}

/** A light like the table's: with another kind, every shader would have to be compiled again. */
function lamp(): THREE.DirectionalLight {
  const light = new THREE.DirectionalLight('#ffffff', Math.PI);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.8;
  light.shadow.radius = 2;
  Object.assign(light.shadow.camera, { left: -420, right: 420, top: 300, bottom: -300, near: 200, far: 6000 });
  return light;
}
