import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { type Train, type TrainSpec, powerOf, sim, unitsOf } from '../../app/fleet';
import { stepSim } from '../../app/sim';
import { useStore } from '../../app/store';
import type { Topology } from '../../core/layout';
import { Ride } from '../../core/motion';
import { carPoses, trainFits } from '../../core/train';
import { type TrainType, type Unit, mannerOf, trainType } from '../../data/trains';
import { CLICK_SLOP } from '../crowds';
import { TRACK, placeAt } from '../drawing/look';
import { workshop } from '../drawing/workshop';
import { Exhaust } from './exhaust';
import { running } from './running';
import { Smoke } from './smoke';
import { TrainModel, prepare } from './trainModel';

/** A frame that took too long must not fling the trains down the line. */
const LONGEST_STEP = 0.05;
const stepOf = (dt: number): number => Math.min(dt, LONGEST_STEP);

/** How far beside a car a click still counts as one on it, and how high the cars are. */
const NEAR_IT = 5;
const HIGH = 30;

const frame = new THREE.Object3D();
const ray = new THREE.Ray();
const box = new THREE.Box3();
const hit = new THREE.Vector3();

/** What the mouse can take hold of: a box round every car of a train. It is never drawn. */
class Handle extends THREE.Object3D {
  constructor(private readonly train: number) {
    super();
  }

  override raycast(caster: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const train = running.get(this.train);
    train?.poses.forEach(({ body }, i) => {
      const { length, width } = train.units[i];
      placeAt(frame, body, TRACK.railTop);
      frame.updateMatrix();
      ray.copy(caster.ray).applyMatrix4(frame.matrix.clone().invert());
      box.min.set(-length / 2, -TRACK.railTop, -width / 2 - NEAR_IT);
      box.max.set(length / 2, HIGH, width / 2 + NEAR_IT);
      if (!ray.intersectBox(box, hit)) return;
      const point = hit.clone().applyMatrix4(frame.matrix);
      hits.push({ distance: caster.ray.origin.distanceTo(point), point, object: this });
    });
  }
}

/** Would a click on this train take its controls? Not while the mouse is wanted for something else. */
function canTake(id: number): boolean {
  const { tool, placingTrain, chosen, seat } = useStore.getState();
  return tool.type === 'select' && !placingTrain && chosen !== id && seat !== 'cab';
}

/** A train that is on the table to be seen, and what it was made after. */
interface OnShow {
  spec: TrainSpec;
  type: TrainType;
  units: Unit[];
  model: TrainModel;
  ride: Ride;
  exhaust: Exhaust;
  travelled: number;
  /** The track that it was last seen on. */
  topo?: Topology;
}

/** One train: its cars where the track takes them, swaying and leaning, and what comes out of its chimneys. */
function TrainView({ train: { id, spec, direction }, smoke }: { train: Train; smoke: Smoke }) {
  const invalidate = useThree((s) => s.invalidate);
  const holder = useMemo(() => new THREE.Group(), []);
  const onShow = useRef<OnShow | null>(null);
  const putAway = (): void => {
    onShow.current?.model.group.removeFromParent();
    onShow.current?.model.dispose();
    onShow.current = null;
    running.delete(id);
  };

  const facing = useRef(direction);
  useLayoutEffect(() => {
    facing.current = direction;
    onShow.current?.model.light(direction);
  }, [direction]);

  // some of its cars may have to be made first, and for as long as that takes the train stays as it was, unless it is on another table now
  useLayoutEffect(() => {
    if (onShow.current?.topo !== useStore.getState().topo) putAway();
    const [type, units] = [trainType(spec.type), unitsOf(spec)];
    const cars = prepare(type, units, spec.livery);
    invalidate();
    return workshop.take(() => {
      if (!cars.next().done) return true;
      const model = new TrainModel(type, units, spec.livery);
      model.light(facing.current);
      putAway();
      onShow.current = { spec, type, units, model, ride: new Ride(units, mannerOf(type)), exhaust: new Exhaust(model, smoke), travelled: 0 };
      holder.add(model.group);
      return false;
    });
  }, [holder, smoke, spec, invalidate]);
  const name = `train:${id}`;
  useLayoutEffect(() => () => {
    putAway();
    // the mouse is over it no longer, although it has not moved
    const { hovered, hover } = useStore.getState();
    if (hovered === name) hover(null);
  }, []);

  useFrame((_, dt) => {
    const moving = sim.get(id);
    const train = onShow.current;
    if (!moving || !train) return;
    const step = stepOf(dt);
    const { at, v, a } = moving;
    const { spec: made, type, units, model, ride, exhaust } = train;
    const { top, pull, brake } = powerOf(type);
    const { topo } = useStore.getState();
    train.topo = topo;
    train.travelled += v * step;
    const jostling = ride.couple(v, step);
    const poses = carPoses(topo, at, units, type.gap, ride.closed);
    const rocking = ride.rock(poses, v / top, a / brake, train.travelled / top, step);
    model.place(poses, train.travelled, ride);
    exhaust.step({ travelled: train.travelled, speed: v, effort: (a * Math.sign(v)) / pull }, step);
    running.set(id, { spec: made, units, poses, leans: ride.leans, travelled: train.travelled, axles: model.axles, beat: model.beat });
    if (jostling || rocking) invalidate();
  }, -2);

  const handle = useMemo(() => new Handle(id), [id]);
  const handlers = useMemo(() => {
    const { hover, clickTrain } = useStore.getState();
    return {
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        if (!canTake(id)) return;
        e.stopPropagation();
        hover(name);
      },
      onPointerOut: () => {
        if (useStore.getState().hovered === name) hover(null);
      },
      onClick: (e: ThreeEvent<MouseEvent>) => {
        if (e.delta > CLICK_SLOP || !canTake(id)) return;
        e.stopPropagation();
        clickTrain(id);
        hover(null);
      },
    };
  }, [id]);

  return (
    <>
      <primitive object={holder} name={name} />
      <primitive object={handle} {...handlers} />
    </>
  );
}

/** All the trains on the table. This also drives them, one step every frame, before anything that follows them. */
export function Trains() {
  const trains = useStore((s) => s.trains);
  const invalidate = useThree((s) => s.invalidate);
  const smoke = useMemo(() => new Smoke(), []);
  useEffect(() => () => smoke.dispose(), [smoke]);

  useFrame((_, dt) => {
    const step = stepOf(dt);
    const smoking = smoke.step(step);
    try {
      if (stepSim(step) || smoking) invalidate();
    } catch {
      // the track under a train is not what the train remembers: take it off rather than crash
      const { trains: all, topo, removeTrain } = useStore.getState();
      const lost = all.filter(({ id }) => !trainFits(topo, sim.get(id)!.at));
      for (const { id } of lost.length ? lost : all) removeTrain(id);
    }
  }, -3);

  return (
    <>
      {trains.map((train) => (
        <TrainView key={train.id} train={train} smoke={smoke} />
      ))}
      <primitive object={smoke.group} />
    </>
  );
}
