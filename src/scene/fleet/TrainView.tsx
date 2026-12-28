import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { type Train, powerOf, sim, unitsOf } from '../../app/fleet';
import { stepSim } from '../../app/sim';
import { useStore } from '../../app/store';
import { Ride } from '../../core/motion';
import { carPoses, trainFits } from '../../core/train';
import { mannerOf, trainType } from '../../data/trains';
import { CLICK_SLOP } from '../crowds';
import { TRACK, placeAt } from '../drawing/look';
import { Exhaust } from './exhaust';
import { running } from './running';
import { Smoke } from './smoke';
import { TrainModel } from './trainModel';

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

/** One train: its cars where the track takes them, swaying and leaning, and what comes out of its chimneys. */
function TrainView({ train: { id, spec, direction }, smoke }: { train: Train; smoke: Smoke }) {
  const invalidate = useThree((s) => s.invalidate);
  const type = trainType(spec.type);
  const units = useMemo(() => unitsOf(spec), [spec]);
  const holder = useMemo(() => new THREE.Group(), []);
  const onShow = useRef<{ model: TrainModel; ride: Ride; exhaust: Exhaust; travelled: number } | null>(null);

  useLayoutEffect(() => {
    const model = new TrainModel(type, units, spec.livery);
    onShow.current = { model, ride: new Ride(units, mannerOf(type)), exhaust: new Exhaust(model, smoke), travelled: 0 };
    holder.add(model.group);
    return () => {
      holder.remove(model.group);
      onShow.current = null;
      running.delete(id);
      model.dispose();
    };
  }, [holder, smoke, id, type, units, spec.livery]);
  useLayoutEffect(() => onShow.current?.model.light(direction), [type, units, spec.livery, direction]);

  useFrame((_, dt) => {
    const moving = sim.get(id);
    const train = onShow.current;
    if (!moving || !train) return;
    const step = stepOf(dt);
    const { at, v, a } = moving;
    const { model, ride, exhaust } = train;
    const { top, pull, brake } = powerOf(type);
    train.travelled += v * step;
    const jostling = ride.couple(v, step);
    const poses = carPoses(useStore.getState().topo, at, units, type.gap, ride.closed);
    const rocking = ride.rock(poses, v / top, a / brake, train.travelled / top, step);
    model.place(poses, train.travelled, ride);
    exhaust.step({ travelled: train.travelled, speed: v, effort: (a * Math.sign(v)) / pull }, step);
    running.set(id, { units, poses, leans: ride.leans, travelled: train.travelled, axles: model.axles, beat: model.beat });
    if (jostling || rocking) invalidate();
  }, -2);

  const handle = useMemo(() => new Handle(id), [id]);
  const handlers = useMemo(() => {
    const { hover, clickTrain } = useStore.getState();
    const name = `train:${id}`;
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
      <primitive object={holder} name={`train:${id}`} />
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
