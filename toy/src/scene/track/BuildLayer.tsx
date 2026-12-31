import { type ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { type State, isBuilding, useStore } from '../../app/store';
import { cursor } from '../../app/store/cursor';
import { useTaste } from '../../app/taste';
import { portPose } from '../../core/layout';
import { getDef } from '../../core/pieces';
import { piersUnder } from '../../core/piers';
import { groundOf } from '../../core/terrain/ground';
import { grainAt } from '../camera/framing';
import { CLICK_SLOP, LAYING_SLOP } from '../crowds';
import { MAT, through } from '../drawing/look';
import { ROOM, sightOf } from '../sight';
import { forcedPan } from '../camera/forcedPan';
import { groundAt, useGround } from '../terrain/useGround';
import { pierModel } from './pierModel';
import { trackModel } from './trackModel';
import { isTouchDevice } from '../../toy/sdk';

const OPEN_END = new THREE.RingGeometry(6.5, 9.6, 32);
/** There are so many of them round a turntable that they are smaller there. */
const OPEN_PLACE = new THREE.RingGeometry(3.4, 5.4, 24);
const spot = new THREE.Vector3();

/** How near a second tap has to be to the first one, in CSS pixels, to put down what the first showed. */
const SAME_PLACE = 32;

/** A touch device has no hover either: every tap is only the preview first. */
const touch = isTouchDevice();

/** What is in hand, so that a preview does not carry over to another piece. */
function keyOf(s: State): string {
  if (s.mode !== 'build') return '';
  if (s.tool.type === 'place') return `place:${s.tool.def}`;
  if (s.tool.type === 'scenery') return `scenery:${s.tool.kind}`;
  return '';
}

/** A marker at every end that has nothing joined to it yet. Those in a mountain show through it. */
function OpenEnds() {
  const free = useStore((s) => s.topo.freePorts);
  const buried = useStore((s) => {
    const ground = groundOf(s.layout);
    return ground.isLevel ? '' : s.topo.freePorts.map(({ pose }) => Number(ground.hides(pose.x, pose.y, pose.z))).join('');
  });
  const tables = useStore((s) => s.topo.pieces);
  return free.map(({ ref, pose }, i) => (
    <mesh
      key={`${ref.piece}:${ref.port}`}
      geometry={getDef(tables.get(ref.piece)!.def).places ? OPEN_PLACE : OPEN_END}
      material={buried[i] === '1' ? through(MAT.openEnd) : MAT.openEnd}
      position={[pose.x, pose.z + 0.4, -pose.y]}
      rotation-x={-Math.PI / 2}
    />
  ));
}

/** A pier this near to the end that is joined is there already, under the piece that it is joined to. */
const JOINED = 30;

/** The piece being held, shown where a click would put it, with the piers that would stand under it. */
function GhostPiece() {
  const ghost = useStore((s) => s.ghost);
  const port = useStore((s) => (s.tool.type === 'place' ? s.tool.port : 0));
  const ground = useGround();
  if (!ghost) return null;
  const { piece, snapped, blocked } = ghost;
  const material = blocked ? MAT.ghostBlocked : snapped ? MAT.ghostSnapped : MAT.ghostFree;
  const materials = ground.hidesPiece(piece) ? [material, through(material)] : [material];
  const { x, y, z, h } = piece.pose;
  const joint = portPose(piece, port);
  const piers = piersUnder([piece], groundAt(ground)).filter((pier) => !snapped || Math.hypot(pier.x - joint.x, pier.y - joint.y) > JOINED);
  return materials.map((wash, n) => (
    <group key={n}>
      <mesh geometry={trackModel(piece.def).shape} material={wash} position={[x, z + 0.5, -y]} rotation-y={h} />
      {piers.map((pier, i) => (
        <mesh key={i} geometry={pierModel(pier).geometry} material={wash} position={[pier.x, pier.foot, -pier.y]} rotation-y={pier.h} />
      ))}
    </group>
  ));
}

/** Everything that turns the mouse into track on the table. */
export function BuildLayer() {
  const building = useStore(isBuilding);
  const toolKey = useStore(keyOf);
  const pointerAt = useStore((s) => s.pointerAt);
  const clickTable = useStore((s) => s.clickTable);
  const get = useThree((s) => s.get);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const page = useThree((s) => s.gl.domElement);
  /** Where the last press on the table fell, and what was in hand then. */
  const lastDown = useRef<{
    clientX: number;
    clientY: number;
    x: number;
    y: number;
    lean: { x: number; y: number };
    grain: number;
    key: string;
  } | null>(null);
  /** Where a first tap has shown what is in hand, waiting for a second tap near it. */
  const preview = useRef<{
    clientX: number;
    clientY: number;
    x: number;
    y: number;
    lean: { x: number; y: number };
    grain: number;
    key: string;
  } | null>(null);
  /** A forced pan leaves nothing to confirm: the next tap starts afresh. */
  const panEpoch = useRef(forcedPan.epoch);

  useEffect(() => {
    preview.current = null;
  }, [toolKey]);

  // A setting that changes what may be put down changes the ghost at once, without waiting for the mouse.
  useEffect(
    () =>
      useTaste.subscribe(() => {
        const at = cursor.pointer;
        if (at && !forcedPan.active) pointerAt(at.x, at.y, at.lean, at.grain);
      }),
    [pointerAt],
  );

  // The mouse is followed on the plane of the table top, whatever it is over.
  const pointed = ({ ray, camera }: ThreeEvent<MouseEvent>, tell: typeof pointerAt): void => {
    const sight = sightOf(ray);
    if (sight) tell(sight.x, sight.y, sight.lean, grainAt(camera as THREE.PerspectiveCamera, spot.set(sight.x, 0, -sight.y), get().size.height));
  };

  /** Remember where a press on the table fell, for the click that follows it. */
  const rememberPress = (clientX: number, clientY: number, ray: THREE.Ray): void => {
    const sight = sightOf(ray);
    if (!sight) return;
    const grainSize = grainAt(camera, spot.set(sight.x, 0, -sight.y), size.height);
    pointerAt(sight.x, sight.y, sight.lean, grainSize);
    lastDown.current = { clientX, clientY, x: sight.x, y: sight.y, lean: sight.lean, grain: grainSize, key: keyOf(useStore.getState()) };
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => pointed(e, pointerAt);
  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!touch || forcedPan.active || performance.now() < forcedPan.quietUntil || !keyOf(useStore.getState())) return;
    rememberPress(e.nativeEvent.clientX, e.nativeEvent.clientY, e.ray);
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (forcedPan.active || performance.now() < forcedPan.quietUntil) return;
    if (panEpoch.current !== forcedPan.epoch) {
      preview.current = null;
      panEpoch.current = forcedPan.epoch;
    }
    const state = useStore.getState();
    const key = keyOf(state);
    if (touch && key) {
      const down = lastDown.current && lastDown.current.key === key ? lastDown.current : null;
      const shown = preview.current;
      if (down) {
        // The world position is the one the ghost was made at, not a ray taken later from the click.
        if (shown && shown.key === key && Math.hypot(shown.clientX - down.clientX, shown.clientY - down.clientY) <= SAME_PLACE) {
          preview.current = null;
          // The second tap only confirms; put the ghost back at the first tap's place before placing it.
          pointerAt(shown.x, shown.y, shown.lean, shown.grain);
          clickTable(shown.x, shown.y, shown.lean, shown.grain);
        } else {
          preview.current = { clientX: down.clientX, clientY: down.clientY, x: down.x, y: down.y, lean: down.lean, grain: down.grain, key };
        }
        return;
      }
      // A click without the press we saw (an accessibility click, say): the click itself shows the place first.
      const sight = sightOf(e.ray);
      if (!sight) return;
      const clientX = e.nativeEvent.clientX;
      const clientY = e.nativeEvent.clientY;
      const grainSize = grainAt(camera, spot.set(sight.x, 0, -sight.y), size.height);
      if (shown && shown.key === key && Math.hypot(shown.clientX - clientX, shown.clientY - clientY) <= SAME_PLACE) {
        preview.current = null;
        pointerAt(shown.x, shown.y, shown.lean, shown.grain);
        clickTable(shown.x, shown.y, shown.lean, shown.grain);
      } else {
        preview.current = { clientX, clientY, x: sight.x, y: sight.y, lean: sight.lean, grain: grainSize, key };
      }
      return;
    }
    const slop = state.tool.type === 'select' && !state.placingTrain ? CLICK_SLOP : LAYING_SLOP;
    if (e.delta <= slop) pointed(e, clickTable);
  };

  // A finger that goes straight down does not move first, and the event system may not pass the
  // pointer down on to what is in hand: follow it here, on the way down, before the click comes.
  useEffect(() => {
    if (!touch) return;
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const place = (event: PointerEvent): void => {
      if (event.button !== 0 || event.target !== page || !keyOf(useStore.getState())) return;
      if (forcedPan.active || performance.now() < forcedPan.quietUntil) return;
      if (panEpoch.current !== forcedPan.epoch) {
        preview.current = null;
        panEpoch.current = forcedPan.epoch;
      }
      const box = page.getBoundingClientRect();
      ndc.set(
        // The Toy stage may be CSS-scaled. Use the on-screen box, not the untransformed design size.
        ((event.clientX - box.left) / box.width) * 2 - 1,
        -((event.clientY - box.top) / box.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      rememberPress(event.clientX, event.clientY, raycaster.ray);
    };
    page.addEventListener('pointerdown', place, true);
    return () => page.removeEventListener('pointerdown', place, true);
  }, [camera, size, page, pointerAt]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} onPointerMove={onPointerMove} onPointerDown={onPointerDown} onClick={onClick}>
        <planeGeometry args={[ROOM, ROOM]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {building && <OpenEnds />}
      <GhostPiece />
    </>
  );
}
