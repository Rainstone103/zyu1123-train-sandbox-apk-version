import * as THREE from 'three';
import { type Pose, clamp } from '../../core/math';
import type { Ride } from '../../core/motion';
import type { CarPose } from '../../core/train';
import { type TrainType, type Unit, countryOf, liveryOf, wagonOf } from '../../data/trains';
import { another, crowdMesh, discard } from '../drawing/build';
import { CROWD_INK } from '../drawing/ink';
import { TRACK, placeAt } from '../drawing/look';
import { STOCK, type Stack } from '../trains';
import { axlesOf, bogieFrame, type BogieStyle, setLamps, styleKey, wheelset } from '../trains/kit';

/**
 * Bodies that have been built, the longest unused first, and how many
 * vehicles are using each. Their drawings take up a lot of memory, so only a
 * few that nobody uses are kept, in case they are wanted again.
 */
const bodies = new Map<string, { body: THREE.Group; users: number }>();
const SPARE = 4;

/** What tells a body from the others. A goods wagon is the same behind every engine of its country. */
const nameOf = (type: TrainType, liveryId: string, kind: string): string =>
  type.goods && wagonOf(type.goods, kind) ? `${countryOf(type.family)}:${kind}` : `${type.id}:${liveryOf(type, liveryId).id}:${kind}`;

function fetchBody(type: TrainType, liveryId: string, kind: string) {
  const name = nameOf(type, liveryId, kind);
  const entry = bodies.get(name) ?? { body: STOCK[type.id].body(kind, liveryOf(type, liveryId)), users: 0 };
  bodies.delete(name);
  bodies.set(name, entry);
  return entry;
}

function clearOut(): void {
  const spare = [...bodies].filter(([, { users }]) => !users);
  for (const [name, { body }] of spare.slice(0, -SPARE)) {
    bodies.delete(name);
    discard(body);
  }
}

/** Build the bodies a train is going to need one at a time, for those who have something else to do in between. */
export function* prepare(type: TrainType, units: Unit[], liveryId: string): Generator<void> {
  for (const { model } of units) {
    if (bodies.has(nameOf(type, liveryId, model))) continue;
    fetchBody(type, liveryId, model);
    yield;
  }
}

interface Vehicle {
  body: THREE.Object3D;
  gear?: (travelled: number) => void;
}

/** How high above the rails the point is that a body leans and nods about. */
const PIVOT = 6;
/** An engine whose wheels are held in its frame has hardly any springs: it moves by this part of what others do. */
const STIFF = 0.3;
/**
 * The furthest that a wheel is seen to turn from one frame to the next. At
 * speed it really turns further, but the bolts on it are a quarter turn apart,
 * and it would seem to stand still or to roll backwards.
 */
const BLUR = 0.52;

/**
 * Put a body where it belongs, leaning to its right and pointing up in front
 * by so many radians, on a track that climbs by `climb`.
 */
function seatBody(body: THREE.Object3D, at: Pose, turned: boolean, lean: number, pitch: number, climb: number): void {
  placeAt(body, at, TRACK.railTop, turned ? Math.PI : 0);
  const facing = turned ? -1 : 1;
  // it nods about a point above the rails, and follows a slope about the middle between its bogies
  body.rotation.set(facing * lean, body.rotation.y, facing * (pitch + climb), 'YZX');
  const [c, s] = [Math.cos(at.h) * PIVOT, Math.sin(at.h) * PIVOT];
  body.position.x += c * pitch - s * lean;
  body.position.z -= s * pitch + c * lean;
}

/** All the bogies of one style in a train, which are drawn together: their frames, and their wheels. */
interface Trucks {
  axles: number[];
  wheel: number;
  frames: THREE.InstancedMesh | null;
  wheels: THREE.InstancedMesh;
  /** How far the wheels are seen to have turned, in radians. */
  turn: number;
  /** Which of the vehicle's trucks each of them is. */
  at: [vehicle: number, truck: number][];
}

const holder = new THREE.Object3D();
const matrix = new THREE.Matrix4();

function crowded(model: { geometry: THREE.BufferGeometry }, count: number): THREE.InstancedMesh {
  const mesh = crowdMesh(model.geometry, CROWD_INK, count);
  mesh.frustumCulled = false; // they are never where they were when it was measured
  return mesh;
}

/** A whole train, free to be put anywhere on the track. */
export class TrainModel {
  readonly group = new THREE.Group();
  private readonly vehicles: Vehicle[];
  /** Every chimney and exhaust on the train, and which vehicle it is on. */
  readonly stacks: (Stack & { vehicle: number })[];
  /** How far behind the front of the train each of its axles is. */
  readonly axles: number[] = [];
  private readonly trucks: Trucks[] = [];
  private readonly borrowed: { users: number }[] = [];
  private travelled = 0;

  constructor(
    type: TrainType,
    private readonly units: Unit[],
    liveryId: string,
  ) {
    const stock = STOCK[type.id];
    const styles = new Map<string, { style: BogieStyle; at: [number, number][] }>();
    let head = 0;
    this.vehicles = units.map(({ model: kind, length, insets, trucks = [], gap = type.gap }, i) => {
      const pivots = [insets[0], length - insets[1], ...trucks];
      const entry = fetchBody(type, liveryId, kind);
      entry.users++;
      this.borrowed.push(entry);
      stock.trucks(kind, liveryId).forEach((style, k) => {
        if (!style) return;
        this.axles.push(...axlesOf(style).map((x) => head + pivots[k] - x));
        const key = styleKey(style);
        const like = styles.get(key);
        if (like) like.at.push([i, k]);
        else styles.set(key, { style, at: [[i, k]] });
      });
      this.axles.push(...(stock.axles?.(kind) ?? []).map((x) => head + length / 2 - x));
      head += length + gap;
      const body = another(entry.body);
      this.group.add(body);
      return { body, gear: stock.gear?.(kind, body) };
    });
    clearOut();
    for (const { style, at } of styles.values()) {
      const [axles, frame] = [axlesOf(style), bogieFrame(style)];
      const frames = frame && crowded(frame, at.length);
      const wheels = crowded(wheelset(style), at.length * axles.length);
      this.group.add(wheels);
      if (frames) this.group.add(frames);
      this.trucks.push({ axles, wheel: style.wheel, frames, wheels, turn: 0, at });
    }
    this.stacks = units.flatMap(({ model: kind }, vehicle) => (stock.stacks?.(kind) ?? []).map((stack) => ({ ...stack, vehicle })));
  }

  /** Millimetres from one beat of a steam engine's exhaust to the next. */
  get beat(): number | undefined {
    return this.stacks.find(({ kind }) => kind === 'steam')?.beat;
  }

  bodyOf(vehicle: number): THREE.Object3D {
    return this.vehicles[vehicle].body;
  }

  isTurned(vehicle: number): boolean {
    return !!this.units[vehicle].turned;
  }

  /** The leading end shows its headlights and the trailing one its tail lights. */
  light(direction: 1 | -1): void {
    const last = this.vehicles.length - 1;
    setLamps(this.vehicles[0].body, direction > 0);
    if (this.units[last].turned) setLamps(this.vehicles[last].body, direction < 0);
    else setLamps(this.vehicles[last].body, direction < 0, 'rear-');
  }

  /** Put every part where it belongs once the train has come `travelled` millimetres, with its bodies as they ride. */
  place(poses: CarPose[], travelled = 0, ride?: Pick<Ride, 'leans' | 'pitch'>): void {
    this.vehicles.forEach(({ body, gear }, i) => {
      const give = gear ? STIFF : 1;
      seatBody(body, poses[i].body, this.isTurned(i), (ride?.leans[i] ?? 0) * give, (ride?.pitch ?? 0) * give, poses[i].climb);
      gear?.(travelled);
    });
    const moved = travelled - this.travelled;
    this.travelled = travelled;
    for (const trucks of this.trucks) {
      const { axles, wheel, frames, wheels, at } = trucks;
      trucks.turn += clamp(moved / wheel, -BLUR, BLUR);
      at.forEach(([vehicle, truck], i) => {
        placeAt(holder, poses[vehicle].bogies[truck], TRACK.railTop);
        holder.rotation.set(0, holder.rotation.y, poses[vehicle].slopes[truck], 'YZX');
        holder.updateMatrix();
        frames?.setMatrixAt(i, holder.matrix);
        axles.forEach((x, k) => {
          matrix.makeRotationZ(-trucks.turn).setPosition(x, wheel, 0).premultiply(holder.matrix);
          wheels.setMatrixAt(i * axles.length + k, matrix);
        });
      });
      wheels.instanceMatrix.needsUpdate = true;
      if (frames) frames.instanceMatrix.needsUpdate = true;
    }
  }

  /** The bodies are shared, and stay for as long as they are in use. */
  dispose(): void {
    for (const { frames, wheels } of this.trucks) {
      frames?.dispose();
      wheels.dispose();
    }
    for (const entry of this.borrowed) entry.users--;
    clearOut();
  }
}
