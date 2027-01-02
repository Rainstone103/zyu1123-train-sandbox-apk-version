import * as THREE from 'three';
import type { Layout, SceneryItem } from '../../core/layout';
import { compose, type Pose } from '../../core/math';
import { ROAD_BEND, getSceneryDef, sortOf } from '../../core/scenery';
import { isDrawn, spotsOf } from '../../core/roads/drawn';
import type { Ground } from '../../core/terrain/ground';
import { CELL } from '../../core/terrain/field';
import type { Placed } from '../drawing/crowd';
import { sceneryLook } from '../scenery/looks';
import type { LivingFlags } from './state';

/** The living city mod: scenery cars, boats and people move in memory; the layout is never changed. */

export type LivingSort = 'vehicle' | 'boat' | 'person';

interface Point { x: number; y: number; }
interface Route { points: Point[]; cum: number[]; length: number; loop: boolean; deadEnd: boolean; }
interface Edge { a: number; b: number; points: Point[]; length: number; }
interface Graph { nodes: Point[]; edges: Edge[]; adj: number[][]; }

/** What a driver walks or drives like. 4 ordinary car, 4 special vehicle, 6 people, 2 boats. */
interface Profile { speed: [number, number]; every: [number, number]; pause: [number, number]; chance: number; }

const CAR_AI: readonly Profile[] = [
  { speed: [42, 58], every: [6, 12], pause: [0.7, 2.4], chance: 0.45 },
  { speed: [31, 43], every: [3, 7], pause: [1.2, 3.6], chance: 0.8 },
  { speed: [50, 68], every: [10, 18], pause: [0.4, 1.3], chance: 0.25 },
  { speed: [24, 38], every: [4, 8], pause: [1.8, 4.5], chance: 0.65 },
];
const SPECIAL_AI: readonly Profile[] = [
  { speed: [26, 38], every: [5, 10], pause: [1.4, 4.0], chance: 0.7 },
  { speed: [18, 28], every: [7, 14], pause: [2.0, 5.5], chance: 0.75 },
  { speed: [32, 44], every: [4, 9], pause: [0.8, 2.0], chance: 0.4 },
  { speed: [23, 36], every: [8, 16], pause: [1.0, 3.0], chance: 0.6 },
];
const PEOPLE_AI: readonly Profile[] = [
  { speed: [12, 18], every: [4, 9], pause: [0.6, 2.0], chance: 0.55 },
  { speed: [8, 14], every: [2, 5], pause: [2.0, 6.0], chance: 0.85 },
  { speed: [22, 30], every: [10, 18], pause: [0.2, 0.8], chance: 0.2 },
  { speed: [10, 16], every: [5, 10], pause: [1.5, 4.0], chance: 0.7 },
  { speed: [18, 26], every: [8, 14], pause: [0.25, 1.0], chance: 0.3 },
  { speed: [6, 11], every: [3, 7], pause: [3.0, 7.0], chance: 0.9 },
];
const BOAT_AI: readonly Profile[] = [
  { speed: [10, 18], every: [7, 14], pause: [0.8, 2.5], chance: 0.55 },
  { speed: [4, 9], every: [5, 10], pause: [2.0, 6.0], chance: 0.8 },
];
const SPECIAL_KINDS = new Set(['bus', 'school-bus-west', 'truck', 'trailer', 'fire-engine', 'tractor', 'digger', 'army-tank', 'army-carrier', 'army-truck', 'army-jeep', 'howitzer']);
const MAX_ACTIVE = 160;

export function isLivingItem(item: Pick<SceneryItem, 'kind'>): boolean {
  try {
    const sort = sortOf(item.kind);
    return sort === 'vehicle' || sort === 'boat' || sort === 'person';
  } catch {
    return false;
  }
}

export const livingSortOf = (item: Pick<SceneryItem, 'kind'>): LivingSort | null => {
  try {
    const sort = sortOf(item.kind);
    return sort === 'vehicle' || sort === 'boat' || sort === 'person' ? sort : null;
  } catch {
    return null;
  }
};

const lengthOf = (points: readonly Point[]): number => {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return sum;
};

const nodeKey = ({ x, y }: Point): string => `${Math.round(x)}:${Math.round(y)}`;

function addEdge(graph: Graph, points: readonly Point[]): void {
  if (points.length < 2) return;
  const [first, last] = [points[0], points[points.length - 1]];
  if (Math.hypot(first.x - last.x, first.y - last.y) < 0.5) return;
  const node = (p: Point): number => {
    const key = nodeKey(p);
    const known = graph.nodes.findIndex((one) => nodeKey(one) === key);
    if (known >= 0) return known;
    graph.nodes.push(p);
    graph.adj.push([]);
    return graph.nodes.length - 1;
  };
  const [a, b] = [node(first), node(last)];
  if (a === b) return;
  const index = graph.edges.length;
  graph.edges.push({ a, b, points: points.slice(), length: lengthOf(points) });
  graph.adj[a].push(index);
  graph.adj[b].push(index);
}

function endsOf(item: SceneryItem): Point[] {
  if (isDrawn(item)) return spotsOf(item).map(({ x, y }) => ({ x, y }));
  const ends = getSceneryDef(item.kind).links?.ends;
  if (!ends) return [];
  return ends.map((end) => {
    const at = compose(item.pose, end);
    return { x: at.x, y: at.y };
  });
}

function makeRoute(points: Point[], loop: boolean, deadEnd: boolean): Route {
  const cum: number[] = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return { points, cum, length: cum[cum.length - 1] ?? 0, loop, deadEnd };
}

function loopOf(item: SceneryItem): Route | null {
  const { footprint } = getSceneryDef(item.kind);
  const local: Point[] = [];
  if (footprint.shape === 'rect') {
    const [w, d] = [footprint.w / 2, footprint.d / 2];
    local.push({ x: w, y: d }, { x: -w, y: d }, { x: -w, y: -d }, { x: w, y: -d });
  } else {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      local.push({ x: Math.cos(a) * footprint.r, y: Math.sin(a) * footprint.r });
    }
  }
  const points = local.map(({ x, y }) => {
    const at = compose(item.pose, { x, y, z: 0, h: 0 });
    return { x: at.x, y: at.y };
  });
  if (!points.length) return null;
  points.push(points[0]);
  const route = makeRoute(points, true, false);
  return route.length > 3 ? route : null;
}

function bendPoints(item: SceneryItem): Point[] {
  // A road-bend is a quarter circle of ROAD_BEND radius; use the curve, not a chord through the houses.
  const radius = ROAD_BEND;
  const half = 25;
  const points: Point[] = [];
  for (let i = 0; i <= 12; i++) {
    const angle = Math.PI + (Math.PI / 2) * (i / 12);
    const at = compose(item.pose, { x: radius - half + radius * Math.cos(angle), y: radius - half + radius * Math.sin(angle), z: 0, h: 0 });
    points.push({ x: at.x, y: at.y });
  }
  return points;
}

function buildGraph(items: readonly SceneryItem[], accept: (item: SceneryItem) => boolean): Graph {
  const graph: Graph = { nodes: [], edges: [], adj: [] };
  for (const item of items) {
    if (!accept(item)) continue;
    const points = endsOf(item);
    if (item.kind === 'road-bend' && points.length === 2) addEdge(graph, bendPoints(item));
    else if (points.length === 2) addEdge(graph, points);
    else if (points.length > 2) {
      const center = compose(item.pose, { x: 0, y: 0, z: 0, h: 0 });
      for (const end of points) addEdge(graph, [{ x: center.x, y: center.y }, end]);
    }
  }
  return graph;
}

const nearestNode = (graph: Graph, x: number, y: number): number => {
  let best = -1;
  let far = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    const one = graph.nodes[i];
    const distance = Math.hypot(one.x - x, one.y - y);
    if (distance < far) {
      far = distance;
      best = i;
    }
  }
  return best;
};

function routeFrom(graph: Graph, start: number): Route | null {
  if (start < 0 || !graph.adj[start]?.length) return null;
  const points: Point[] = [graph.nodes[start]];
  let at = start;
  let previous = -1;
  let deadEnd = false;
  for (let step = 0; step < 30; step++) {
    const options = graph.adj[at].filter((edge) => edge !== previous);
    if (!options.length) {
      deadEnd = true;
      break;
    }
    const edge = graph.edges[options[Math.floor(Math.random() * options.length)]];
    if (!edge) break;
    const forward = edge.a === at;
    const line = forward ? edge.points : edge.points.slice().reverse();
    for (let i = 1; i < line.length; i++) points.push(line[i]);
    at = forward ? edge.b : edge.a;
    previous = graph.edges.indexOf(edge);
  }
  if (points.length < 2) return null;
  const route = makeRoute(points, false, deadEnd);
  return route.length > 1 ? route : null;
}

function segmentAt(route: Route, distance: number, hint = 0): number {
  const d = route.loop ? ((distance % route.length) + route.length) % route.length : Math.min(Math.max(distance, 0), route.length);
  let i = Math.min(Math.max(hint, 0), route.points.length - 2);
  while (i < route.points.length - 2 && d > route.cum[i + 1]) i++;
  while (i > 0 && d < route.cum[i]) i--;
  return i;
}

function pointAt(route: Route, distance: number, segment = 0, lane = 0): { x: number; y: number; h: number } {
  const d = route.loop ? ((distance % route.length) + route.length) % route.length : Math.min(Math.max(distance, 0), route.length);
  const i = Math.min(Math.max(segment, 0), route.points.length - 2);
  const [a, b] = [route.points[i], route.points[i + 1]];
  const span = route.cum[i + 1] - route.cum[i];
  const t = span > 0 ? Math.min(Math.max((d - route.cum[i]) / span, 0), 1) : 0;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const fx = span > 0 ? (b.x - a.x) / span : 0;
  const fy = span > 0 ? (b.y - a.y) / span : 0;
  // Vehicles keep to the right of the direction of travel.
  return { x: x + fy * lane, y: y - fx * lane, h: Math.atan2(-(b.x - a.x), b.y - a.y) };
}

function routeAt(route: Route, distance: number): { x: number; y: number; h: number } {
  return pointAt(route, distance, segmentAt(route, distance));
}

function reverseRoute(route: Route): Route {
  return makeRoute(route.points.slice().reverse(), false, route.deadEnd);
}

interface Entity {
  id: string;
  kind: string;
  variant: number;
  sort: LivingSort;
  placed: Placed;
  route: Route | null;
  dist: number;
  seg: number;
  wait: number;
  drive: number;
  speed: number;
  profile: Profile;
  phase: number;
  z: number;
  temporary: boolean;
  base: Pose;
}

export interface Tally {
  vehicle: { permanent: number; temporary: number };
  boat: { permanent: number; temporary: number };
}

/** One runtime for a table; all of its poses are kept apart from the saved layout. */
export class LivingRuntime {
  private readonly entities: Entity[] = [];
  private readonly placed = new Map<string, Placed>();
  private readonly vehicleGraph: Graph;
  private readonly peopleGraph: Graph;
  private readonly boatGraph: Graph;
  private readonly boatLoops: Route[] = [];
  private nextId = 1;
  readonly tally: Tally = { vehicle: { permanent: 0, temporary: 0 }, boat: { permanent: 0, temporary: 0 } };

  constructor(
    private readonly layout: Layout,
    private readonly ground: Ground,
    ) {
    const scenery = layout.scenery;
    this.vehicleGraph = buildGraph(scenery, (item) => {
      try {
        if (sortOf(item.kind) !== 'road') return false;
        return isDrawn(item) || (getSceneryDef(item.kind).passes ?? 0) >= 20;
      } catch { return false; }
    });
    this.peopleGraph = buildGraph(scenery, (item) => {
      try { return sortOf(item.kind) === 'road'; } catch { return false; }
    });
    this.boatGraph = buildGraph(scenery, (item) => {
      try { return sortOf(item.kind) === 'water' && !!getSceneryDef(item.kind).links?.ends; } catch { return false; }
    });
    for (const item of scenery) {
      try {
        if (sortOf(item.kind) !== 'water' || getSceneryDef(item.kind).links?.ends) continue;
      } catch { continue; }
      const loop = loopOf(item);
      if (loop) this.boatLoops.push(loop);
    }
    let active = 0;
    for (const kind of ['vehicle', 'boat', 'person'] as const) {
      for (const item of scenery) {
        if (livingSortOf(item) !== kind) continue;
        // Cars and boats come first; when there are too many things to animate, people stay at their original places.
        const allowed = kind !== 'person' || active < MAX_ACTIVE;
        const route = allowed ? this.initialRoute(item, kind) : null;
        const base = this.basePose(item, route);
        const placed = this.makePlaced(item, base);
        const profile = this.profileFor(kind, item.kind);
        const entity: Entity = {
          id: item.id, kind: item.kind, variant: item.variant, sort: kind, placed, route,
          dist: 0, seg: 0, wait: 0, drive: this.randomBetween(profile.every), speed: this.randomBetween(profile.speed),
          profile, phase: Math.random() * Math.PI * 2, z: base.z, temporary: false, base,
        };
        this.add(entity);
        if (allowed) active++;
      }
    }
  }

  private randomBetween([a, b]: readonly [number, number]): number { return a + Math.random() * (b - a); }

  private profileFor(sort: LivingSort, kind: string): Profile {
    const list = sort === 'vehicle' ? (SPECIAL_KINDS.has(kind) ? SPECIAL_AI : CAR_AI) : sort === 'boat' ? BOAT_AI : PEOPLE_AI;
    return list[Math.floor(Math.random() * list.length)];
  }

  private initialRoute(item: SceneryItem, sort: LivingSort): Route | null {
    const { pose } = item;
    if (sort === 'vehicle') return routeFrom(this.vehicleGraph, nearestNode(this.vehicleGraph, pose.x, pose.y));
    if (sort === 'person') return routeFrom(this.peopleGraph, nearestNode(this.peopleGraph, pose.x, pose.y));
    const river = routeFrom(this.boatGraph, nearestNode(this.boatGraph, pose.x, pose.y));
    if (river) return river;
    return this.boatLoops.length ? this.boatLoops[Math.floor(Math.random() * this.boatLoops.length)] : null;
  }

  private routeFor(sort: LivingSort): Route | null {
    const graph = sort === 'vehicle' ? this.vehicleGraph : sort === 'boat' ? this.boatGraph : this.peopleGraph;
    if (graph.nodes.length && Math.random() < 0.85) {
      const route = routeFrom(graph, Math.floor(Math.random() * graph.nodes.length));
      if (route) return route;
    }
    if (sort === 'boat' && this.boatLoops.length) return this.boatLoops[Math.floor(Math.random() * this.boatLoops.length)];
    return null;
  }

  private basePose(item: SceneryItem, route: Route | null): Pose {
    if (!route) return { ...item.pose, z: this.ground.standing(item) };
    const at = routeAt(route, 0);
    return { ...item.pose, x: at.x, y: at.y, z: this.ground.standing(item), h: at.h };
  }

  private makePlaced(item: SceneryItem, pose: Pose): Placed {
    const look = sceneryLook({ ...item, pose }, this.ground.under(pose));
    return { id: item.id, model: look.model, pose: { ...pose }, fit: look.fit, flat: look.flat };
  }

  private add(entity: Entity): void {
    this.entities.push(entity);
    this.placed.set(entity.id, entity.placed);
    if (entity.sort !== 'person') this.tally[entity.sort][entity.temporary ? 'temporary' : 'permanent']++;
  }

  private remove(entity: Entity): void {
    const index = this.entities.indexOf(entity);
    if (index >= 0) this.entities.splice(index, 1);
    this.placed.delete(entity.id);
    if (entity.sort !== 'person') this.tally[entity.sort][entity.temporary ? 'temporary' : 'permanent']--;
  }

  private spawn(sort: 'vehicle' | 'boat', kind: string, variant: number, temporary: boolean): boolean {
    const route = this.routeFor(sort);
    if (!route) return false;
    const id = `live:${this.nextId++}`;
    const item: SceneryItem = { id, kind, variant, pose: { x: 0, y: 0, z: 0, h: 0 } };
    const base = this.basePose(item, route);
    const placed = this.makePlaced(item, base);
    const profile = this.profileFor(sort, kind);
    const entity: Entity = {
      id, kind, variant, sort, placed, route, dist: 0, seg: 0, wait: 0, drive: this.randomBetween(profile.every),
      speed: this.randomBetween(profile.speed), profile, phase: Math.random() * Math.PI * 2, z: base.z, temporary, base,
    };
    this.add(entity);
    return true;
  }

  /** Is this end of a route a dead end within 100 grid cells of the world's edge? */
  private atEdge(x: number, y: number): boolean {
    const { west, east, south, north } = this.layout.board;
    return Math.min(x - west, east - x, y - south, north - y) <= 100 * CELL;
  }

  apply(crowd: { update(poses: ReadonlyMap<string, { pose: Pose; fit?: THREE.Matrix4 }>): boolean }, moving: LivingFlags): boolean {
    const poses = new Map<string, { pose: Pose; fit?: THREE.Matrix4 }>();
    for (const entity of this.entities) if (moving[entity.sort]) poses.set(entity.id, { pose: entity.placed.pose, fit: entity.placed.fit });
    return crowd.update(poses);
  }

  list(): Placed[] { return [...this.placed.values()]; }

  private readonly stepTime = 0.05;
  private accumulator = 0;
  private simulation = 0;

  /** Step the whole city at a fixed 20 Hz, so a 60 fps picture only redraws it every third frame. */
  tick(dt: number, moving: LivingFlags): { advanced: boolean; changed: boolean } {
    if (!moving.vehicle && !moving.boat && !moving.person) {
      this.accumulator = 0;
      return { advanced: false, changed: false };
    }
    this.accumulator += Math.min(dt, 0.1);
    let advanced = false;
    let changed = false;
    while (this.accumulator >= this.stepTime) {
      this.accumulator -= this.stepTime;
      this.simulation += this.stepTime;
      changed = this.step(this.stepTime, moving) || changed;
      advanced = true;
    }
    return { advanced, changed };
  }

  private step(dt: number, moving: LivingFlags): boolean {
    const exits: Entity[] = [];
    for (const entity of this.entities) {
      if (!moving[entity.sort]) continue;
      if (entity.route) {
        if (entity.wait > 0) entity.wait = Math.max(0, entity.wait - dt);
        else {
          entity.drive -= dt;
          if (entity.drive <= 0) {
            if (Math.random() < entity.profile.chance && !entity.route.loop) entity.wait = this.randomBetween(entity.profile.pause);
            entity.drive = this.randomBetween(entity.profile.every);
          }
          if (entity.wait <= 0) {
            entity.dist += entity.speed * dt;
            if (entity.dist >= entity.route.length) {
              if (entity.route.loop) {
                entity.dist %= entity.route.length;
                entity.seg = 0;
              } else {
                const end = routeAt(entity.route, entity.route.length);
                const edge = entity.route.deadEnd && this.atEdge(end.x, end.y);
                if (entity.sort !== 'person' && edge) {
                  exits.push(entity);
                  continue;
                }
                // A dead end inside the table is not a way out: turn round and go back.
                entity.route = reverseRoute(entity.route);
                entity.dist = 0;
                entity.seg = 0;
              }
            }
          }
        }
      }
      if (entity.route) entity.seg = segmentAt(entity.route, entity.dist, entity.seg);
      const at = entity.route ? pointAt(entity.route, entity.dist, entity.seg, entity.sort === 'vehicle' ? 4 : 0) : { x: entity.base.x, y: entity.base.y, h: entity.base.h };
      const boat = entity.sort === 'boat';
      const bob = boat ? Math.sin(this.simulation * 1.55 + entity.phase) * 0.7 : 0;
      const yaw = boat ? Math.sin(this.simulation * 1.1 + entity.phase) * 0.035 : 0;
      entity.placed.pose = { x: at.x, y: at.y, z: entity.z + bob, h: at.h + yaw };
    }
    let changed = false;
    for (const entity of exits) {
      const { kind, variant, temporary, sort } = entity;
      this.remove(entity);
      changed = true;
      if (sort !== 'person' && !temporary) {
        this.spawn(sort, kind, variant, false);
        if (Math.random() < 0.25) this.spawn(sort, kind, variant, true);
      }
    }
    return changed;
  }
}
