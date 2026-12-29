import * as THREE from 'three';
import type { Assembly, Model } from '../../drawing/build';
import { type Paint, paint } from '../../drawing/ink';
import { type Drawing, STREET } from './sheet';

/**
 * What the buildings are put together with, in model millimetres (1:150).
 * Each model is built round its own origin on the table: x to its right, y
 * up, and its front facing -z, which is +y on the layout.
 */

/** A point in 0–1 derived from an item's variant, different for each `salt`. */
export const pick = (variant: number, salt: number): number => {
  const v = Math.sin(variant * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const choose = <T>(list: readonly T[], variant: number, salt: number): T => list[Math.floor(pick(variant, salt) * list.length)];

export type Spot = readonly [x: number, y: number, z: number];

/** All that a kind of thing can look like: how each look is made, by its name. A kind with only one look has it under ''. */
export type Looks = Readonly<Record<string, () => Assembly | Site>>;
/** The looks of several kinds, by the names of the kinds. */
export type Kinds = Readonly<Record<string, Looks>>;

/** One look for each of these. */
export const each = <T extends string>(names: readonly T[], make: (name: T) => Assembly | Site): Looks => Object.fromEntries(names.map((name) => [name, () => make(name)]));

const less = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Spot, b: Spot): Spot => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Spot, b: Spot): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** As far from a spot as `by` times the way `a`. */
const beyond = (from: Spot, a: Spot, by: number): Spot => [from[0] + a[0] * by, from[1] + a[1] * by, from[2] + a[2] * by];
const unit = (a: Spot): Spot => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};

/**
 * Faces written straight into one list. A house has hundreds of them, and to
 * make a geometry of each and merge them all would take far longer.
 */
class Faces {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  readonly paint: number[] = [];
  readonly index: number[] = [];

  corner(at: Spot, normal: Spot, coat: Paint, u = -1, v = -1): number {
    this.position.push(...at);
    this.normal.push(...normal);
    this.paint.push(...coat);
    this.uv.push(u, v);
    return this.position.length / 3 - 1;
  }

  /** A flat patch with three corners or more, anticlockwise as seen from in front. */
  patch(corners: readonly Spot[], coat: Paint, on?: Drawing): void {
    const normal = unit(cross(less(corners[1], corners[0]), less(corners[2], corners[0])));
    const first = this.position.length / 3;
    corners.forEach((at, i) => {
      if (!on) this.corner(at, normal, coat);
      else {
        const [u, v, du, dv] = on.at;
        this.corner(at, normal, coat, u + (i === 1 || i === 2 ? du : 0), v + (i > 1 ? dv : 0));
      }
    });
    for (let i = 2; i < corners.length; i++) this.index.push(first, first + i - 1, first + i);
  }
}

const WHITE = paint('#ffffff');

interface Rod {
  /** Radius at the far end, when it tapers. */
  to?: number;
  sides?: number;
  /** Wrapped once round it. */
  on?: Drawing;
  open?: boolean;
  casts?: boolean;
}

/**
 * A building in the making. Everything is given as somebody sees it who stands
 * in front of the wall being worked on: u to the right, v up and w towards them.
 */
export class Site {
  /** What throws a shadow, and what is too small for its shadow to be missed. */
  private readonly mass = new Faces();
  private readonly trim = new Faces();
  private from: Spot = [0, 0, 0];
  private right: Spot = [1, 0, 0];
  private up: Spot = [0, 1, 0];
  private out: Spot = [0, 0, 1];

  /** Turn to a wall that faces the given way: 0 is towards +z, a half turn the front of a model. Its foot has its middle at x, y, z. */
  facing(turn: number, x = 0, y = 0, z = 0): this {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    this.from = [x, y, z];
    this.right = [c, 0, -s];
    this.up = [0, 1, 0];
    this.out = [s, 0, c];
    return this;
  }

  /** Work for a while somewhere else on the same wall: moved, turned about the upright, or tilted back from it. */
  at(u: number, v: number, w: number, make: () => void, turn = 0, tilt = 0): this {
    let { right, up, out } = this;
    const mix = (a: Spot, b: Spot, angle: number): Spot => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
    };
    if (turn) [right, out] = [mix(right, out, -turn), mix(out, right, turn)];
    if (tilt) [up, out] = [mix(up, out, -tilt), mix(out, up, tilt)];
    return this.moved(this.spot(u, v, w), right, up, out, make);
  }

  private moved(at: Spot, wayRight: Spot, wayUp: Spot, wayOut: Spot, make: () => void): this {
    const { from, right, up, out } = this;
    [this.from, this.right, this.up, this.out] = [at, wayRight, wayUp, wayOut];
    make();
    [this.from, this.right, this.up, this.out] = [from, right, up, out];
    return this;
  }

  /** How much there is of what throws a shadow, to know later what has come since. */
  get built(): number {
    return this.mass.index.length;
  }

  /**
   * Work on the skin of something round that has been built `since`: on the
   * face through which one leaves it, going from (u, v, w) in the direction
   * that `turn` and `up` give, and flat on that face.
   */
  onto(since: number, u: number, v: number, w: number, turn: number, up: number, make: () => void): this {
    const { index, position } = this.mass;
    const from = this.spot(u, v, w);
    const way = this.way(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up));
    const corner = (i: number): Spot => [position[index[i] * 3], position[index[i] * 3 + 1], position[index[i] * 3 + 2]];
    let far = 0;
    let face: { out: Spot; middle: Spot } | undefined;
    for (let i = since; i < index.length; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
      const out = cross(less(b, a), less(c, a));
      const along = dot(out, way);
      const t = dot(out, less(a, from)) / along;
      if (along <= 0 || t <= far) continue;
      const at = beyond(from, way, t);
      if ([[a, b], [b, c], [c, a]].some(([p, q]) => dot(cross(less(q, p), less(at, p)), out) < 0)) continue;
      far = t;
      face = { out: unit(out), middle: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3] };
    }
    if (!face) return this;
    // half way to the middle of the face, or what lies there would stick out over its edge
    const at = beyond(from, way, far);
    const { out, middle } = face;
    const right = unit(cross([0, 1, 0], out));
    return this.moved(beyond(at, less(middle, at), 0.5), right, cross(out, right), out, make);
  }

  private spot(u: number, v: number, w: number): Spot {
    const { from, right, up, out } = this;
    return [
      from[0] + right[0] * u + up[0] * v + out[0] * w,
      from[1] + right[1] * u + up[1] * v + out[1] * w,
      from[2] + right[2] * u + up[2] * v + out[2] * w,
    ];
  }

  private way(u: number, v: number, w: number): Spot {
    return less(this.spot(u, v, w), this.from);
  }

  /** A flat patch lying on the wall, or `w` in front of it. */
  rect(coat: Paint, u0: number, u1: number, v0: number, v1: number, w = 0.15): this {
    this.trim.patch([this.spot(u0, v0, w), this.spot(u1, v0, w), this.spot(u1, v1, w), this.spot(u0, v1, w)], coat);
    return this;
  }

  /** Any flat shape without hollows, its corners anticlockwise. */
  shape(coat: Paint, points: ReadonlyArray<readonly [u: number, v: number]>, w = 0.15): this {
    this.trim.patch(points.map(([u, v]) => this.spot(u, v, w)), coat);
    return this;
  }

  disc(coat: Paint, u: number, v: number, r: number, w = 0.15, sides = 14): this {
    return this.shape(coat, Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return [u + r * Math.cos(a), v + r * Math.sin(a)];
    }), w);
  }

  /** A drawing on the wall, its lower edge in the middle at (u, v). */
  drawn(what: Drawing, u: number, v: number, w = 0.15, width = what.width, height = what.height): this {
    const h = width / 2;
    this.trim.patch([this.spot(u - h, v, w), this.spot(u + h, v, w), this.spot(u + h, v + height, w), this.spot(u - h, v + height, w)], WHITE, what);
    return this;
  }

  /** A drawing cut out round, its middle at (u, v). */
  roundel(what: Drawing, u: number, v: number, r: number, w = 0.15, sides = 18): this {
    const [s, t, ds, dt] = what.at;
    const first = this.trim.position.length / 3;
    for (let i = 0; i < sides; i++) {
      const [x, y] = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)];
      this.trim.corner(this.spot(u + x * r, v + y * r, w), this.out, WHITE, s + ds * (0.5 + x / 2), t + dt * (0.5 + y / 2));
      if (i > 1) this.trim.index.push(first, first + i - 1, first + i);
    }
    return this;
  }

  /** A box. It throws a shadow if it is large enough for that to show. */
  block(coat: Paint, u0: number, u1: number, v0: number, v1: number, w0: number, w1: number, casts?: boolean): this {
    const [, middle, long] = [u1 - u0, v1 - v0, w1 - w0].sort((a, b) => a - b);
    const faces = (casts ?? (middle >= 3 && long >= 7)) ? this.mass : this.trim;
    const p = (i: number): Spot => this.spot(i & 1 ? u1 : u0, i & 2 ? v1 : v0, i & 4 ? w1 : w0);
    for (const [a, b, c, d] of [[4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4]]) {
      faces.patch([p(a), p(b), p(c), p(d)], coat);
    }
    return this;
  }

  /** A board with a drawing on its front, its lower edge in the middle at (u, v) and its back at `w`. */
  board(what: Drawing, coat: Paint, u: number, v: number, w = 0, thick = 0.9): this {
    const h = what.width / 2;
    this.block(coat, u - h, u + h, v, v + what.height, w, w + thick);
    return this.drawn(what, u, v, w + thick + 0.05);
  }

  /** A board that stands out from the wall, to be read from both sides by people walking past. Two arms hold it, unless something else does. */
  flag(what: Drawing, coat: Paint, u: number, v: number, w = 0.8, thick = 1.2, held = false): this {
    const h = thick / 2;
    this.block(coat, u - h, u + h, v, v + what.height, w, w + what.width);
    if (!held && w > 0) for (const arm of [0.12, 0.84]) this.block(coat, u - 0.25, u + 0.25, v + what.height * arm, v + what.height * arm + 0.5, 0, w, false);
    this.at(u, v, w + what.width / 2, () => this.drawn(what, 0, 0, h + 0.05), Math.PI / 2);
    this.at(u, v, w + what.width / 2, () => this.drawn(what, 0, 0, h + 0.05), -Math.PI / 2);
    return this;
  }

  /** A prism: an outline seen from in front, its corners anticlockwise and without hollows, between two depths. */
  prism(coat: Paint, points: ReadonlyArray<readonly [u: number, v: number]>, w0: number, w1: number, casts = true): this {
    const faces = casts ? this.mass : this.trim;
    faces.patch(points.map(([u, v]) => this.spot(u, v, w1)), coat);
    faces.patch([...points].reverse().map(([u, v]) => this.spot(u, v, w0)), coat);
    points.forEach(([u, v], i) => {
      const [a, b] = points[(i + 1) % points.length];
      faces.patch([this.spot(u, v, w1), this.spot(u, v, w0), this.spot(a, b, w0), this.spot(a, b, w1)], coat);
    });
    return this;
  }

  /** Any flat patch in space, its corners anticlockwise as seen from outside. */
  facet(coat: Paint, corners: readonly Spot[], casts = true, on?: Drawing): this {
    (casts ? this.mass : this.trim).patch(corners.map((c) => this.spot(...c)), on ? WHITE : coat, on);
    return this;
  }

  /** A round bar from one point to another. */
  rod(coat: Paint, a: Spot, b: Spot, r: number, { to = r, sides = 7, on, open = false, casts = false }: Rod = {}): this {
    const faces = casts ? this.mass : this.trim;
    const along = unit(less(this.spot(...b), this.spot(...a)));
    const side = unit(cross(Math.abs(along[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], along));
    const other = cross(along, side);
    const [start, end] = [this.spot(...a), this.spot(...b)];
    const ring = Array.from({ length: sides + 1 }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return [side[0] * c + other[0] * s, side[1] * c + other[1] * s, side[2] * c + other[2] * s] as Spot;
    });
    const first = faces.position.length / 3;
    ring.forEach((n, i) => {
      const u = on ? on.at[0] + on.at[2] * (i / sides) : -1;
      faces.corner(beyond(start, n, r), n, on ? WHITE : coat, u, on ? on.at[1] : -1);
      faces.corner(beyond(end, n, to), n, on ? WHITE : coat, u, on ? on.at[1] + on.at[3] : -1);
      if (i) faces.index.push(first + i * 2 - 2, first + i * 2, first + i * 2 - 1, first + i * 2 - 1, first + i * 2, first + i * 2 + 1);
    });
    if (open) return this;
    const cap = ring.slice(0, -1);
    if (to) faces.patch(cap.map((n) => beyond(end, n, to)), coat);
    if (r) faces.patch(cap.map((n) => beyond(start, n, r)).reverse(), coat);
    return this;
  }

  /** A ball, or anything squashed or stretched like one. `rough` is how far its outline strays from that, as a part of its size. */
  ball(coat: Paint, u: number, v: number, w: number, ru: number, rv = ru, rw = ru, { round = 9, rows = 5, casts = false, on, rough = 0 }: { round?: number; rows?: number; casts?: boolean; on?: Drawing; rough?: number } = {}): this {
    const faces = casts ? this.mass : this.trim;
    const first = faces.position.length / 3;
    for (let r = 0; r <= rows; r++) {
      const up = (r / rows - 0.5) * Math.PI;
      for (let c = 0; c <= round; c++) {
        const a = (c / round - 0.5) * Math.PI * 2; // the middle of a drawing comes to the front
        const [x, y, z] = [Math.cos(up) * Math.sin(a), Math.sin(up), Math.cos(up) * Math.cos(a)];
        // leaves do not grow in the shape of a ball
        const k = rough && r && r < rows ? 1 + rough * Math.sin(((c % round) * 2.4 + r * 1.7 + u + w) * 1.9) : 1;
        const at = this.spot(u + x * ru * k, v + y * rv * k, w + z * rw * k);
        const [s, t, ds, dt] = on?.at ?? [-1, -1, 0, 0];
        faces.corner(at, unit(this.way(x / ru, y / rv, z / rw)), on ? WHITE : coat, s + (ds * c) / round, t + (dt * r) / rows);
        if (!r || !c) continue;
        const here = first + r * (round + 1) + c;
        const [p, q, m, n] = [here - round - 2, here - round - 1, here, here - 1];
        if (r > 1) faces.index.push(p, q, m);
        if (r < rows) faces.index.push(p, m, n);
      }
    }
    return this;
  }

  /** The finished building. */
  model(): Model {
    const { mass, trim } = this;
    const joined = (of: 'position' | 'normal' | 'uv'): Float32Array => {
      const all = new Float32Array(mass[of].length + trim[of].length);
      all.set(mass[of]);
      all.set(trim[of], mass[of].length);
      return all;
    };
    const colours = new Uint8Array(mass.paint.length + trim.paint.length);
    colours.set(mass.paint);
    colours.set(trim.paint, mass.paint.length);
    const before = mass.position.length / 3;
    const index = new (before + trim.position.length / 3 > 65535 ? Uint32Array : Uint16Array)(mass.index.length + trim.index.length);
    index.set(mass.index);
    trim.index.forEach((i, k) => (index[mass.index.length + k] = i + before));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(joined('position'), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(joined('normal'), 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(joined('uv'), 2));
    geometry.setAttribute('paint', new THREE.BufferAttribute(colours, 4, true));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    return { geometry, material: STREET, casts: mass.index.length };
  }
}
