import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, type Paint, inked, paint } from './ink';

/** Small helpers for putting models together out of simple solids. Sizes are model millimetres. */

/** A box of the given size, centred on (x, y, z). */
export function box(sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate(x, y, z);
  return g;
}

/**
 * A cylinder lying along one axis, centred on (x, y, z). `rFar` gives the
 * radius at the far end (the +axis end) when it tapers; zero makes a cone.
 */
export function rod(
  r: number,
  length: number,
  axis: 'x' | 'y' | 'z',
  x = 0,
  y = 0,
  z = 0,
  sides = 12,
  rFar = r,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rFar, r, length, sides);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

const ALONG_X = new THREE.Vector3(1, 0, 0);

export type Point = readonly [x: number, y: number, z: number];

/** A thin square bar from one point to another. */
export function bar(from: Point, to: Point, thickness: number): THREE.BufferGeometry {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const g = new THREE.BoxGeometry(a.distanceTo(b), thickness, thickness);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ALONG_X, b.clone().sub(a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/** A rail bent out of one pipe, along a line of points. */
export const pipe = (points: readonly Point[], thickness: number): THREE.BufferGeometry[] => points.slice(1).map((to, i) => bar(points[i], to, thickness));

/**
 * A flat polygon standing in the plane x = `x`, facing +x. Its points are
 * (a, y) as seen from in front: a to the viewer's right, y up, listed
 * counter-clockwise. The texture is stretched over the polygon's bounding box.
 */
export function facePolygon(points: ReadonlyArray<readonly [number, number]>, x: number): THREE.BufferGeometry {
  let minA = Infinity;
  let maxA = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [a, y] of points) {
    minA = Math.min(minA, a);
    maxA = Math.max(maxA, a);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const position: number[] = [];
  const uv: number[] = [];
  const normal: number[] = [];
  const push = ([a, y]: readonly [number, number]): void => {
    position.push(x, y, -a); // the viewer's right is -z when looking back along x
    uv.push((a - minA) / (maxA - minA), (y - minY) / (maxY - minY));
    normal.push(1, 0, 0);
  };
  const centre = [(minA + maxA) / 2, (minY + maxY) / 2] as const;
  for (let i = 0; i < points.length; i++) {
    push(centre);
    push(points[i]);
    push(points[(i + 1) % points.length]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Where a skin ends: at one x all round, or at an x that depends on the point (z, y) of its profile. */
type Edge = number | ((z: number, y: number) => number);

/**
 * A skin stretched along x between x0 and x1 over a profile of (z, y) points.
 * The profile runs from +z to -z, so the skin faces up and outwards.
 */
export function skin(profile: ReadonlyArray<readonly [number, number]>, x0: Edge, x1: Edge): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const count = profile.length;
  // The normal at each profile point, from its neighbours: the tangent turned
  // a quarter, which is up at the crown and outwards at the shoulders.
  const normals = profile.map((_, i) => {
    const [za, ya] = profile[Math.max(i - 1, 0)];
    const [zb, yb] = profile[Math.min(i + 1, count - 1)];
    const len = Math.hypot(zb - za, yb - ya);
    return [(za - zb) / len, (yb - ya) / len] as const; // (ny, nz)
  });
  const vertex = (i: number, end: 0 | 1): void => {
    const [z, y] = profile[i];
    const edge = end ? x1 : x0;
    position.push(typeof edge === 'number' ? edge : edge(z, y), y, z);
    normal.push(0, normals[i][0], normals[i][1]);
    uv.push(end, i / (count - 1));
  };
  for (let i = 0; i < count - 1; i++) {
    vertex(i, 0);
    vertex(i, 1);
    vertex(i + 1, 1);
    vertex(i, 0);
    vertex(i + 1, 1);
    vertex(i + 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** A model: one solid with everything on it, and what to draw it with. */
export interface Model {
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  /** How much of its index, from the start, is of parts that throw a shadow. All of it unless given. */
  casts?: number;
}

/** A solid with its paint on it, stripped of whatever would keep it from being merged with others. */
function coat(solid: THREE.BufferGeometry, paint: Paint, uv: THREE.BufferAttribute): THREE.BufferGeometry {
  const { position, normal } = solid.attributes;
  const bytes = new Uint8Array(position.count * 4);
  for (let i = 0; i < position.count; i++) bytes.set(paint, i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setAttribute('uv', uv);
  g.setAttribute('paint', new THREE.BufferAttribute(bytes, 4, true));
  // stock solids are indexed and most of the hand-made ones are not
  g.setIndex(solid.index ?? Array.from({ length: position.count }, (_, i) => i));
  return g;
}

/** Room round each drawing on a shared sheet, so that they do not run into each other seen from afar. */
const MARGIN = 6;

/** Several drawings on one sheet, and where on it each of them is: its corner and size as parts of the whole. */
function pack(drawings: HTMLCanvasElement[]): { canvas: HTMLCanvasElement; at: Map<HTMLCanvasElement, [number, number, number, number]> } {
  const widest = Math.max(2048, ...drawings.map((d) => d.width + 2 * MARGIN));
  const spots: { drawing: HTMLCanvasElement; x: number; y: number }[] = [];
  let [x, y, shelf, wide] = [0, 0, 0, 0];
  for (const drawing of [...drawings].sort((a, b) => b.height - a.height)) {
    const [w, h] = [drawing.width + 2 * MARGIN, drawing.height + 2 * MARGIN];
    if (x + w > widest) [x, y, shelf] = [0, y + shelf, 0];
    spots.push({ drawing, x: x + MARGIN, y: y + MARGIN });
    x += w;
    wide = Math.max(wide, x);
    shelf = Math.max(shelf, h);
  }
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, y + shelf];
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  const at = new Map<HTMLCanvasElement, [number, number, number, number]>();
  for (const { drawing, x: left, y: top } of spots) {
    const { width: w, height: h } = drawing;
    // its outermost pixels carry on into the margin
    const across = [[0, 1, left - MARGIN, MARGIN], [0, w, left, w], [w - 1, 1, left + w, MARGIN]];
    const down = [[0, 1, top - MARGIN, MARGIN], [0, h, top, h], [h - 1, 1, top + h, MARGIN]];
    for (const [sx, sw, dx, dw] of across) {
      for (const [sy, sh, dy, dh] of down) ctx.drawImage(drawing, sx, sy, sw, sh, dx, dy, dw, dh);
    }
    at.set(drawing, [left / wide, 1 - (top + h) / canvas.height, w / wide, h / canvas.height]);
  }
  return { canvas, at };
}

const WHITE = paint('#ffffff');

/** Puts a model together out of painted solids and drawings, so that it ends up as a single mesh. */
export class Assembly {
  private readonly solids: THREE.BufferGeometry[] = [];
  private readonly drawings = new Map<HTMLCanvasElement, THREE.BufferGeometry[]>();

  add(coating: Paint, ...solids: THREE.BufferGeometry[]): this {
    for (const solid of solids) {
      const nowhere = new Float32Array(solid.attributes.position.count * 2).fill(-1);
      this.solids.push(coat(solid, coating, new THREE.BufferAttribute(nowhere, 2)));
    }
    return this;
  }

  /** Paste a drawing on: the solid's uv runs from 0 to 1 across it. */
  paste(drawing: HTMLCanvasElement, solid: THREE.BufferGeometry, coating = WHITE): this {
    const coated = coat(solid, coating, solid.attributes.uv.clone() as THREE.BufferAttribute);
    const list = this.drawings.get(drawing);
    if (list) list.push(coated);
    else this.drawings.set(drawing, [coated]);
    return this;
  }

  /** Everything of another assembly, moved to where `at` takes it. */
  include(other: Assembly, at: THREE.Matrix4): this {
    this.solids.push(...other.solids.map((solid) => solid.clone().applyMatrix4(at)));
    for (const [drawing, solids] of other.drawings) {
      const list = this.drawings.get(drawing) ?? [];
      list.push(...solids.map((solid) => solid.clone().applyMatrix4(at)));
      this.drawings.set(drawing, list);
    }
    return this;
  }

  /** A model that is finished already, moved to where `at` takes it. It has to be in plain paint: what is drawn on it would be lost. */
  stand({ geometry }: Model, at: THREE.Matrix4): this {
    this.solids.push(geometry.clone().applyMatrix4(at));
    return this;
  }

  model(): Model {
    if (!this.drawings.size) return { geometry: mergeGeometries(this.solids), material: INK };
    const { canvas, at } = pack([...this.drawings.keys()]);
    const pasted = [...this.drawings].flatMap(([drawing, solids]) => {
      const [u, v, du, dv] = at.get(drawing) as [number, number, number, number];
      for (const { attributes } of solids) {
        for (let i = 0; i < attributes.uv.count; i++) {
          attributes.uv.setXY(i, u + attributes.uv.getX(i) * du, v + attributes.uv.getY(i) * dv);
        }
      }
      return solids;
    });
    return { geometry: mergeGeometries([...this.solids, ...pasted]), material: inked(asTexture(canvas)) };
  }

  mesh(): THREE.Mesh {
    const { geometry, material } = this.model();
    return solidMesh(geometry, material);
  }
}

/** A mesh that throws a shadow and has shadows fall on it. */
export function solidMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Free what a model of its own takes up on the graphics card. */
export function discard(model: THREE.Object3D): void {
  model.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    const { geometry, material } = part as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    geometry.dispose();
    if (material === INK || !material.uniforms.uSheet) return; // shared by many
    (material.uniforms.uSheet.value as THREE.Texture).dispose();
    material.dispose();
  });
}

/** A canvas to draw on in millimetres with y up, the way the models are measured. */
export function sheet(width: number, height: number, pxPerMm: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * pxPerMm);
  canvas.height = Math.round(height * pxPerMm);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.setTransform(canvas.width / width, 0, 0, -canvas.height / height, 0, canvas.height);
  return { canvas, ctx, px: canvas.width / width };
}

export function asTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A colour made darker (factor below 1) or lighter (above 1). */
export const shade = (color: string, factor: number): string =>
  `#${new THREE.Color(color).multiplyScalar(factor).getHexString()}`;

/**
 * What lettering is set in: typefaces that come with a Mac, then their like on
 * Windows, where those beginning with ST need Office, and then those of Linux.
 * The simplified characters of China need faces of their own: a Japanese one
 * draws some of them its own way and lacks others.
 */
const FACES = {
  japanese: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "PingFang SC", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
  /** Strokes of one thickness, for numbers and notices. */
  hei: '"PingFang SC", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  /** Thick and thin strokes, as in a printed book. */
  song: '"Songti SC", "STZhongsong", "SimSun", "Noto Serif CJK SC", serif',
  /** After stones cut under the Northern Wei: the name on the newest of the fast trains. */
  wei: '"Weibei SC", "Kaiti SC", "STXinwei", "KaiTi", "Noto Serif CJK SC", serif',
  /** Written with a brush, in one go. */
  xing: '"Xingkai SC", "Kaiti SC", "STXingkai", "KaiTi", "Noto Serif CJK SC", serif',
  /** Written with a brush, stroke by stroke. */
  kai: '"Kaiti SC", "KaiTi", "Noto Serif CJK SC", serif',
  /** Broad and low, as clerks wrote under the Han: the name on the first of the fast trains. */
  li: '"Libian SC", "Weibei SC", "Kaiti SC", "STLiti", "KaiTi", "Noto Serif CJK SC", serif',
} as const;
export type Face = keyof typeof FACES;

/**
 * Text in pixel space on a sheet whose own units are millimetres with y up,
 * which would mirror it. The patch it stands on is left a little see-through,
 * which `inked` reads as a request not to draw lines over the lettering.
 */
export function letter(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  maxWidth?: number,
  face: Face = 'japanese',
): void {
  const m = ctx.getTransform();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size * m.a}px ${FACES[face]}`;
  const limit = maxWidth === undefined ? undefined : maxWidth * m.a;
  ctx.fillText(text, x * m.a + m.e, y * m.d + m.f, limit);
  const wide = Math.min(ctx.measureText(text).width, limit ?? Infinity) + size * m.a * 0.3;
  const tall = size * m.a * 1.3;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.fillRect(x * m.a + m.e - wide / 2, y * m.d + m.f - tall / 2, wide, tall);
  ctx.restore();
}

const cache = new Map<string, unknown>();

/** Build something once and reuse it under a key. */
export function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}
