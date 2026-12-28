import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { facePolygon } from '../../drawing/build';

/** A line of points: round a shape if it is closed, along its edge if it is not. */
export type Outline = ReadonlyArray<readonly [number, number]>;

/** An oval as an outline of points, anticlockwise. */
export const oval = (x: number, y: number, rx: number, ry = rx, points = 28): [number, number][] =>
  Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2;
    return [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  });

/** The same outline on both sides of the centre line: points for the right half, from the bottom up. */
export const mirrored = (right: Outline): [number, number][] => [
  ...right.map(([a, y]): [number, number] => [a, y]),
  ...[...right].reverse().filter(([a]) => a !== 0).map(([a, y]): [number, number] => [-a, y]),
];

/** The same for points (d, a) seen from above. */
export const twin = (half: Outline): [number, number][] => mirrored(half.map(([d, a]) => [a, d] as const)).map(([a, d]) => [d, a]);

/** An outline of (z, y) points stretched along x, closed at both ends. */
export function prism(points: ReadonlyArray<readonly [number, number]>, x0: number, x1: number): THREE.BufferGeometry {
  // an end faces its viewer, to whose right z runs backwards at the front and forwards at the rear
  const front = facePolygon(points.map(([z, y]) => [-z, y] as const).reverse(), x1);
  const back = facePolygon(points, -x0).rotateY(Math.PI);
  const position: number[] = [];
  const uv: number[] = [];
  points.forEach(([za, ya], i) => {
    const [zb, yb] = points[(i + 1) % points.length];
    // a face looking outwards for an outline that runs up the +z side
    position.push(x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  });
  const skinned = new THREE.BufferGeometry();
  skinned.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  skinned.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  skinned.computeVertexNormals();
  return mergeGeometries([front, back, skinned]);
}

/** A flat plate: an outline of (x, z) points, given counter-clockwise from above with z towards the viewer, between two heights. */
export function slab(points: ReadonlyArray<readonly [number, number]>, y0: number, y1: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

/** An outline of (x, y) points standing upright lengthwise, `half` thick to either side of z. */
export function slabUp(points: ReadonlyArray<readonly [number, number]>, half: number, z = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: half * 2, bevelEnabled: false }).translate(0, 0, z - half);
}

/** A plate whose lower outline differs from its upper one: a skirt drawn in towards the rail, a plough that juts out. */
export function tapered(lower: Outline, upper: Outline, y0: number, y1: number): THREE.BufferGeometry {
  const count = lower.length;
  const position: number[] = [];
  const uv: number[] = [];
  const corner = ([x, z]: readonly [number, number], y: number): void => {
    position.push(x, y, z);
    uv.push(0, 0);
  };
  const middle = (points: Outline): [number, number] => [
    points.reduce((sum, [x]) => sum + x, 0) / count,
    points.reduce((sum, [, z]) => sum + z, 0) / count,
  ];
  // walk round so that the faces look outwards, whichever way the outline was given
  const area = lower.reduce((sum, [x, z], i) => sum + x * lower[(i + 1) % count][1] - lower[(i + 1) % count][0] * z, 0);
  const step = area > 0 ? -1 : 1;
  for (let k = 0; k < count; k++) {
    const i = (k * step + count) % count;
    const j = (i + step + count) % count;
    corner(lower[i], y0);
    corner(lower[j], y0);
    corner(upper[j], y1);
    corner(lower[i], y0);
    corner(upper[j], y1);
    corner(upper[i], y1);
    corner(upper[i], y1);
    corner(upper[j], y1);
    corner(middle(upper), y1);
    corner(lower[j], y0);
    corner(lower[i], y0);
    corner(middle(lower), y0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return toCreasedNormals(g, 0.6);
}

/** A rectangle with rounded corners, as an outline of (z, y) points for a prism. */
export function rounded(z0: number, z1: number, y0: number, y1: number, r: number): [number, number][] {
  const points: [number, number][] = [];
  const corners = [[z1 - r, y0 + r, -90], [z1 - r, y1 - r, 0], [z0 + r, y1 - r, 90], [z0 + r, y0 + r, 180]];
  for (const [z, y, from] of corners) {
    for (let i = 0; i <= 4; i++) {
      const a = ((from + i * 22.5) * Math.PI) / 180;
      points.push([z + r * Math.cos(a), y + r * Math.sin(a)]);
    }
  }
  return points;
}

/**
 * The rounded roof of a cab: it rises from an edge at x0, bowed like the front
 * below it, to `rise` above `base`, and ends in an upright edge at x1.
 */
export function dome(x0: number, x1: number, half: number, base: number, rise: number, bow = 0): THREE.BufferGeometry {
  const [along, across] = [14, 24];
  const back = Math.sign(x1 - x0);
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const height = (u: number, v: number): number =>
    base + rise * (1 - (1 - u) ** 2.3) ** (1 / 2.3) * (1 - Math.abs(v) ** 2.8) ** (1 / 2.8);
  for (let r = 0; r <= along + 1; r++) {
    // the last row comes back down to the base, which makes the upright end
    const u = (Math.min(r, along) / along) ** 1.5;
    for (let c = 0; c <= across; c++) {
      const v = -Math.cos((Math.PI * c) / across);
      const edge = x0 + back * bow * Math.abs(v) ** 3;
      position.push(edge + (x1 - edge) * u, r > along ? base : height(u, v), v * half);
      uv.push(u, c / across);
      if (!r || !c) continue;
      const at = r * (across + 1) + c;
      const [p, q, t, s] = [at - across - 2, at - across - 1, at, at - 1];
      if (back > 0) index.push(p, q, t, p, t, s);
      else index.push(p, t, q, p, s, t);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return toCreasedNormals(g, 0.6);
}

/**
 * A surface through rows of (x, y, z) points. The rows follow each other forwards, each runs from the +z side over to the other.
 * Where it turns by more than `crease` radians it has an edge.
 */
export function loft(rows: [number, number, number][][], crease = 0.6): THREE.BufferGeometry {
  const across = rows[0].length;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(rows.flatMap((row, r) => row.flatMap((_, c) => [r / (rows.length - 1), c / (across - 1)])), 2));
  const index: number[] = [];
  for (let r = 1; r < rows.length; r++) {
    for (let c = 1; c < across; c++) {
      const at = r * across + c;
      index.push(at - across - 1, at - 1, at, at - across - 1, at, at - across);
    }
  }
  g.setIndex(index);
  return toCreasedNormals(g, crease);
}
