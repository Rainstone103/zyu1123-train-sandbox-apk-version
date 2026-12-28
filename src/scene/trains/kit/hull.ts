import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, facePolygon } from '../../drawing/build';
import { paint } from '../../drawing/ink';
import { Car } from './car';
import { M } from './materials';
import { SidePen, bothSides } from './pen';
import { type Outline, prism } from './solids';

/** The section of a streamlined body at one distance back from its tip. */
export interface Station {
  /** Distance from the tip. */
  d: number;
  top: number;
  bottom: number;
  half: number;
  /** Height where it is widest. */
  belt: number;
  /** Squareness above the belt: 2 is an ellipse, more is boxier, less is a hump with hollow flanks. */
  e: number;
  /** How far the lower edge is drawn in. */
  tuck: number;
  /** How far a skirt hangs down from that edge. */
  hem?: number;
  /** How deep its flanks are hollow half way up to the crown, where a cab stands on shoulders. */
  hollow?: number;
  /** How far the wall below the belt swells out, for a body that leans in from its waist up to the gutter. */
  swell?: number;
}

const FIELDS = ['top', 'bottom', 'half', 'belt', 'e', 'tuck', 'hem', 'hollow', 'swell'] as const;

/** The section at a distance from the tip, passing smoothly through the stations given. */
export function stationAt(stations: Station[], d: number): Station {
  const last = stations.length - 1;
  if (!last) return { ...stations[0], d };
  let i = stations.findIndex((s) => s.d >= d);
  if (i < 0) return { ...stations[last], d };
  if (i === 0) i = 1;
  const [a, b] = [stations[i - 1], stations[i]];
  const before = stations[i - 2] ?? a;
  const after = stations[i + 1] ?? b;
  const h = b.d - a.d;
  const t = (d - a.d) / h;
  const out = { d } as Station;
  for (const f of FIELDS) {
    const [from, to] = [a[f] ?? 0, b[f] ?? 0];
    // monotone cubic: no bulges between stations
    const slope = (p: Station, q: Station): number => (q.d === p.d ? 0 : ((q[f] ?? 0) - (p[f] ?? 0)) / (q.d - p.d));
    const s = slope(a, b);
    const limit = (m: number): number => (s === 0 || m * s <= 0 ? 0 : Math.sign(s) * Math.min(Math.abs(m), 3 * Math.abs(s)));
    const ma = i === 1 ? s : limit((slope(before, a) + s) / 2);
    const mb = i === last ? 0 : limit((s + slope(b, after)) / 2);
    const t2 = t * t;
    const t3 = t2 * t;
    out[f] = (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * h * ma + (3 * t2 - 2 * t3) * to + (t3 - t2) * h * mb;
  }
  return out;
}

const LOWER = 5;
const UPPER = 18;

/**
 * Above the belt a section is a superellipse, t^e + h^e = 1, with t the part
 * of the half width and h that of the height. Below 2 that would come to a
 * ridge along the crown, so there it is a bell, h = (1 - t^2)^q, as full as the
 * superellipse half way out.
 */
const bell = (e: number): number => Math.log(1 - 0.5 ** e) / e / Math.log(0.75);

/** Half the width of a section at a part `h` of the height from its belt to its crown. */
function widthAt(s: Station, h: number): number {
  const full = s.half * (s.e < 2 ? Math.sqrt(1 - h ** (1 / bell(s.e))) : (1 - h ** s.e) ** (1 / s.e));
  return s.hollow ? full - s.hollow * Math.max(1 - ((h - 0.55) / 0.3) ** 2, 0) ** 2 : full;
}

/** The same at a part `t` of the height from its lower edge up to its belt. */
const wallAt = (s: Station, t: number): number => s.half - (1 - t) ** 2 * (s.tuck - (s.swell ?? 0) * t);

/** The lowest point of a section, skirt included. */
const footOf = (s: Station): number => s.bottom - (s.hem ?? 0);

/** Half a section, from the lower edge out to the belt and over to the crown, as (z, y). */
export function halfSection(s: Station): [number, number][] {
  const line: [number, number][] = [[s.half - s.tuck, footOf(s)]];
  for (let i = 0; i <= LOWER; i++) {
    const t = i / LOWER;
    line.push([wallAt(s, t), s.bottom + (s.belt - s.bottom) * t]);
  }
  for (let i = 1; i <= UPPER; i++) {
    const a = (Math.PI / 2) * (i / UPPER);
    const out = s.e < 2 ? Math.cos(a) : Math.cos(a) ** (2 / s.e);
    const up = Math.sin(a) ** (s.e < 2 ? 2 * bell(s.e) : 2 / s.e);
    line.push([s.hollow ? widthAt(s, up) : s.half * out, s.belt + (s.top - s.belt) * up]);
  }
  return line;
}

/** The surface of a streamlined body, for laying things on that have to follow its curves. */
export class Hull {
  constructor(
    private readonly stations: Station[],
    private readonly length: number,
  ) {}

  /** Half the width `d` back from the tip at height y, or -1 where the body does not reach. */
  private halfAt(d: number, y: number): number {
    const s = stationAt(this.stations, d);
    if (y < footOf(s) || y > s.top) return -1;
    if (y < s.bottom) return s.half - s.tuck;
    if (y <= s.belt) return wallAt(s, (y - s.bottom) / (s.belt - s.bottom));
    return widthAt(s, (y - s.belt) / (s.top - s.belt));
  }

  /** How far back from the tip the surface is met at height y, z off the centre line. */
  private depthAt(y: number, z: number): number {
    const reaches = (d: number): boolean => this.halfAt(d, y) >= Math.abs(z);
    if (reaches(0)) return 0;
    // from the tip back to the first place that is wide enough: further on the skirts may be cut away
    const last = this.stations[this.stations.length - 1].d;
    let near = 0;
    let far = last;
    for (let i = 1; i <= 60; i++) {
      const d = last * (i / 60) ** 1.7;
      if (reaches(d)) {
        far = d;
        break;
      }
      near = d;
    }
    if (near === last) return last;
    for (let i = 0; i < 20; i++) {
      const mid = (near + far) / 2;
      if (reaches(mid)) far = mid;
      else near = mid;
    }
    return far;
  }

  /** Height of the surface `d` back from the tip, z off the centre line. */
  private topAt(d: number, z: number): number {
    const s = stationAt(this.stations, d);
    const t = Math.min(Math.abs(z) / s.half, 1);
    let up = s.e < 2 ? (1 - t * t) ** bell(s.e) : (1 - t ** s.e) ** (1 / s.e);
    // in a hollow it is lower than that: narrow it down
    for (let step = up / 2; s.hollow && step > 1e-4; step /= 2) if (widthAt(s, Math.max(up - step, 0)) < Math.abs(z)) up -= step;
    return s.belt + (s.top - s.belt) * up;
  }

  /** Something seen from in front. Points are (a, y), with a to the viewer's right. */
  onFront(outline: Outline, hole?: Outline): THREE.BufferGeometry {
    return this.lay(outline, hole, (a, y) => [this.length / 2 - this.depthAt(y, a), y, -a]);
  }

  /** A point of the front, seen at (a, y) as in `onFront`, moved `out` from the surface. */
  front(a: number, y: number, out = 0): THREE.Vector3 {
    const p = new THREE.Vector3(this.length / 2 - this.depthAt(y, a), y, -a);
    return p.addScaledVector(this.facing(p), out);
  }

  /** Something seen from above, such as a windscreen that lies back. Points are (d, a), with d back from the tip. */
  onTop(outline: Outline): THREE.BufferGeometry {
    const seen = outline.map(([d, a]) => [-a, -d] as const);
    return this.lay(seen, undefined, (z, x) => [this.length / 2 + x, this.topAt(-x, z), z]);
  }

  /** Something seen from the side. Points are (d, y), with d back from the tip. */
  onSide(outline: Outline, side: 1 | -1): THREE.BufferGeometry {
    const seen = outline.map(([d, y]) => [side > 0 ? -d : d, y] as const);
    return this.lay(seen, undefined, (p, y) => {
      const d = Math.abs(p);
      return [this.length / 2 - d, y, side * this.halfAt(d, y)];
    });
  }

  /** Which way the surface faces at a point on it. */
  private facing(p: THREE.Vector3): THREE.Vector3 {
    const [d, h] = [this.length / 2 - p.x, 0.05];
    const half = (dd: number, dy: number): number => Math.max(this.halfAt(Math.max(d + dd, 0), p.y + dy), 0);
    const n = new THREE.Vector3((half(h, 0) - half(-h, 0)) / (2 * h), (half(0, -h) - half(0, h)) / (2 * h), Math.sign(p.z));
    return n.normalize();
  }

  /** A point of the flank, `d` back from the tip at height y, moved `out` from the surface. */
  flank(d: number, y: number, side: 1 | -1, out = 0): THREE.Vector3 {
    const p = new THREE.Vector3(this.length / 2 - d, y, side * this.halfAt(d, y));
    return p.addScaledVector(this.facing(p), out);
  }

  /** A point above the body, `d` back from the tip and `a` off the centre line, `out` from its surface. */
  crown(d: number, a: number, out = 0): THREE.Vector3 {
    const [h, half] = [0.05, a || 0.01];
    const up = (dd: number, da: number): number => this.topAt(Math.max(d + dd, 0), half + da);
    const n = new THREE.Vector3((up(h, 0) - up(-h, 0)) / (2 * h), 1, (up(0, -h) - up(0, h)) / (2 * h)).normalize();
    return new THREE.Vector3(this.length / 2 - d, this.topAt(d, a), a).addScaledVector(n, out);
  }

  /** A seam between two panels: a ribbon that follows the surface through points seen from in front. */
  seam(line: Outline, wide = 0.17): THREE.BufferGeometry {
    const at = ([a, y]: Outline[number]): THREE.Vector3 => new THREE.Vector3(this.length / 2 - this.depthAt(y, a), y, -a);
    const on = [at(line[0])];
    // where the surface lies back, points that look close together from in front are far apart on it
    const reach = (from: Outline[number], to: Outline[number], halvings: number): void => {
      const end = at(to);
      if (halvings && on[on.length - 1].distanceTo(end) > 0.4) {
        const between = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
        reach(from, between, halvings - 1);
        reach(between, to, halvings - 1);
      } else on.push(end);
    };
    line.slice(1).forEach((to, i) => reach(line[i], to, 5));
    const position: number[] = [];
    const normal: number[] = [];
    const index: number[] = [];
    on.forEach((p, i) => {
      const along = on[Math.min(i + 1, on.length - 1)].clone().sub(on[Math.max(i - 1, 0)]);
      const up = this.facing(p);
      normal.push(up.x, up.y, up.z, up.x, up.y, up.z);
      const across = along.cross(up).normalize().multiplyScalar(wide / 2);
      const lifted = p.clone().addScaledVector(up, 2 * LIFT);
      for (const q of [lifted.clone().sub(across), lifted.add(across)]) position.push(q.x, q.y, q.z);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i, 2 * i - 2, 2 * i + 1, 2 * i - 1, 2 * i - 2, 2 * i, 2 * i + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    return g;
  }

  /** Cut an outline up fine, move every point onto the body and lift it a hair off the paint. */
  private lay(
    outline: Outline,
    hole: Outline | undefined,
    place: (right: number, up: number) => [number, number, number],
  ): THREE.BufferGeometry {
    const shape = new THREE.Shape(outline.map(([a, y]) => new THREE.Vector2(a, y)));
    if (hole) shape.holes.push(new THREE.Path(hole.map(([a, y]) => new THREE.Vector2(a, y))));
    const cut = new TessellateModifier(0.7, 14).modify(new THREE.ShapeGeometry(shape, 1));
    cut.deleteAttribute('normal');
    const g = mergeVertices(cut, 1e-3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...place(p.getX(i), p.getY(i)));
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + n.getX(i) * LIFT, p.getY(i) + n.getY(i) * LIFT, p.getZ(i) + n.getZ(i) * LIFT);
    }
    return g;
  }
}

/** How far something laid on a body stands off its paint, so that the two do not flicker through each other. */
const LIFT = 0.08;

export interface StreamPlan {
  length: number;
  /**
   * From the tip back to the first full section, which then runs to the rear end. One station: no nose.
   * Where the first is not at 0, the car lays a front of its own before it.
   */
  stations: Station[];
  side(pen: SidePen): void;
  fit(kit: Car, hull: Hull): void;
  /** Colour of an ordinary end wall with a narrow gangway. Without it, covers close the gap to the next car. */
  endWall?: string;
  /** Colour of those covers. */
  hood?: string;
  /** The body reaches down to the rails and is cut away over its bogies, so that a car without a nose has several stations too. */
  wells?: boolean;
  px?: number;
}

/** Faces meeting at more than this angle meet in an edge; at less, in a curve. */
const CREASE = 1.3;

/**
 * A car shaped by its cross-sections. The paint is laid on from the side, so
 * anything drawn above the outline, such as a windscreen, wraps over the top.
 */
export function buildStreamliner(plan: StreamPlan): Car {
  const { length, stations, wells, px = 12 } = plan;
  const kit = new Car();
  const full = stations[stations.length - 1];
  const nosed = stations.length > 1 && stations[0].half < full.half;
  const low = Math.min(...stations.map(footOf));
  const high = Math.max(...stations.map((s) => s.top));

  // at every station, and in between: close together at the tip, where the shape changes fastest
  const cuts = stations.map((s) => s.d);
  const nose = wells ? stations.find((s) => s.half === full.half && s.top === full.top)!.d : full.d;
  const first = stations[0].d;
  for (let i = 1; nosed && i < 56; i++) {
    const d = first + (nose - first) * (i / 56) ** 1.7;
    if (!stations.some((s) => Math.abs(s.d - d) < 0.4)) cuts.push(d);
  }
  cuts.sort((a, b) => a - b);
  if (full.d < length) cuts.push(length);

  // Each section is closed underneath. The first is drawn once more with no
  // width at all, which closes the front if the nose is a blunt one.
  const rows = cuts.map((d): [number, number][] => {
    const half = halfSection(stationAt(stations, d));
    return [[0, half[0][1]], ...half];
  });
  rows.unshift(rows[0].map(([, y]) => [0, y]));
  cuts.unshift(first);
  const per = rows[0].length;
  const drawings = bothSides(length, low, high, px, (pen) => plan.side(pen));
  ([1, -1] as const).forEach((side, k) => {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    rows.forEach((row, r) => {
      const x = length / 2 - cuts[r];
      const u = 1 - cuts[r] / length;
      for (const [z, y] of row) {
        position.push(x, y, side * z);
        uv.push(side > 0 ? u : 1 - u, (y - low) / (high - low));
      }
      if (!r) return;
      for (let i = 0; i < per - 1; i++) {
        const [a, b, c, d] = [(r - 1) * per + i, (r - 1) * per + i + 1, r * per + i + 1, r * per + i];
        if (side > 0) index.push(a, b, c, a, c, d);
        else index.push(a, c, b, a, d, c);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const smooth = toCreasedNormals(g, CREASE);
    // the two halves meet along the centre line without a crease
    const [p, n] = [smooth.attributes.position, smooth.attributes.normal];
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getZ(i)) > 1e-4) continue;
      const len = Math.hypot(n.getX(i), n.getY(i)) || 1;
      n.setXYZ(i, n.getX(i) / len, n.getY(i) / len, 0);
    }
    kit.paste(drawings[k], smooth);
  });

  const cap = (s: Station): [number, number][] => {
    const right = halfSection(s);
    return [...right, ...right.slice(0, -1).reverse().map(([z, y]): [number, number] => [-z, y])];
  };
  const inner = cap({ ...full, half: full.half * 0.965, top: full.top - 0.4, bottom: full.bottom + 1.4, belt: full.belt });
  const hood = plan.hood ? paint(plan.hood) : M.hood;
  for (const end of nosed ? [-1] : [-1, 1]) {
    const closed = facePolygon(cap(full), length / 2);
    kit.add(plan.endWall ? paint(plan.endWall) : hood, end < 0 ? closed.rotateY(Math.PI) : closed);
    const from = (end * length) / 2;
    if (plan.endWall) kit.add(M.bellows, box(1.6, 12.6, 7.2, from + end * 0.8, full.bottom + 8.3, 0));
    else kit.add(hood, prism(inner, Math.min(from, from + end * 1.55), Math.max(from, from + end * 1.55)));
  }
  if (!wells) kit.add(M.dark, box(length - (nosed ? full.d * 0.7 : 0) - 4, 1, full.half * 1.5, nosed ? -full.d * 0.3 : 0, full.bottom + 0.9, 0));
  plan.fit(kit, new Hull(stations, length));
  return kit;
}
