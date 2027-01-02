import { type ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { type State, isBuilding, tableSeen, useStore } from '../../app/store';
import { cursor } from '../../app/store/cursor';
import { useTaste } from '../../app/taste';
import { portPose } from '../../core/layout';
import { getDef } from '../../core/pieces';
import { footings } from '../../core/footing';
import type { Pose } from '../../core/math';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { piersUnder } from '../../core/piers';
import { groundOf } from '../../core/terrain/ground';
import { CLICK_SLOP, LAYING_SLOP } from '../crowds';
import { MAT, through } from '../drawing/look';
import { presses } from '../presses';
import { ROOM, pointedAt } from '../sight';
import { forcedPan } from '../camera/forcedPan';
import { groundAt, useGround } from '../terrain/useGround';
import { pierParts } from './pierModel';
import { lying } from './lying';
import { trackModel } from './trackModel';
import { isTouchDevice } from '../../heybox/sdk';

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

const OPEN_END = new THREE.RingGeometry(6.5, 9.6, 32);
/** There are so many of them round a turntable that they are smaller there. */
const OPEN_PLACE = new THREE.RingGeometry(3.4, 5.4, 24);
/** A marker at every end that has nothing joined to it yet. Those in a mountain show through it. */
function OpenEnds() {
  const { freePorts, pieces } = useStore((s) => tableSeen(s).topo);
  const buried = useStore((s) => {
    const { layout, topo } = tableSeen(s);
    const ground = groundOf(layout);
    return ground.isLevel ? '' : topo.freePorts.map(({ pose }) => Number(ground.hides(pose.x, pose.y, pose.z))).join('');
  });
  return freePorts.map(({ ref, pose }, i) => (
    <mesh
      key={`${ref.piece}:${ref.port}`}
      geometry={getDef(pieces.get(ref.piece)!.def).places ? OPEN_PLACE : OPEN_END}
      material={buried[i] === '1' ? through(MAT.openEnd) : MAT.openEnd}
      position={[pose.x, pose.z + 0.4, -pose.y]}
      rotation-x={-Math.PI / 2}
    />
  ));
}

const UPRIGHT = new THREE.Matrix4();

/** Part of what is held, stretched or tilted as it will be when it lies there. */
function Part({ geometry, material, fit = UPRIGHT, at }: { geometry: THREE.BufferGeometry; material: THREE.Material; fit?: THREE.Matrix4; at: Pose }) {
  return (
    <group position={[at.x, at.z, -at.y]} rotation-y={at.h}>
      <mesh geometry={geometry} material={material} matrix={fit} matrixAutoUpdate={false} />
    </group>
  );
}

/** A pier this near to the end that is joined is there already, under the piece that it is joined to. */
const JOINED = 30;

/** The piece being held, shown where a click would put it, with the piers that would stand under it. */
function GhostPiece() {
  const ghost = useStore((s) => s.ghost);
  const port = useStore((s) => (s.tool.type === 'place' ? s.tool.port : 0));
  const layout = useStore((s) => s.layout);
  const ground = useGround();
  if (!ghost) return null;
  const { piece, snapped, blocked } = ghost;
  const material = blocked ? MAT.ghostBlocked : snapped ? MAT.ghostSnapped : MAT.ghostFree;
  const materials = ground.hidesPiece(piece) ? [material, through(material)] : [material];
  const { x, y, z, h } = piece.pose;
  const joint = portPose(piece, port);
  const piers = piersUnder([piece], groundAt(ground)).filter((pier) => !snapped || Math.hypot(pier.x - joint.x, pier.y - joint.y) > JOINED);
  const parts = footings({ ...layout, pieces: [...layout.pieces, piece] }, groundAt(ground), piers).flatMap((pier, i) => pierParts(pier, `${i}`));
  const { of, fit } = lying(piece.def);
  return materials.map((wash, n) => (
    <group key={n}>
      <Part geometry={trackModel(of).shape} fit={fit} material={wash} at={{ x, y, z: z + 0.5, h }} />
      {parts.map(({ id, pose: at, model, fit: own }) => (
        <Part key={id} geometry={model.geometry} fit={own} material={wash} at={at} />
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
  const controls = useThree((s) => s.controls) as OrbitControls | null;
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
  /** A free road drawn with one finger: where it went down and whether it has moved. */
  const roadDrag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const lastRoadTap = useRef<{ x: number; y: number; when: number } | null>(null);
  const suppressClick = useRef(0);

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
    const at = pointedAt(ray, camera, get().size.height);
    if (at) tell(at.x, at.y, at.lean, at.grain);
  };

  /** Remember where a press on the table fell, for the click that follows it. */
  const rememberPress = (clientX: number, clientY: number, ray: THREE.Ray): void => {
    const at = pointedAt(ray, camera, size.height);
    if (!at) return;
    pointerAt(at.x, at.y, at.lean, at.grain);
    lastDown.current = { clientX, clientY, x: at.x, y: at.y, lean: at.lean, grain: at.grain, key: keyOf(useStore.getState()) };
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    pointed(e, pointerAt);
    const drag = roadDrag.current;
    if (drag && e.nativeEvent.pointerType === 'touch' && Math.hypot(e.nativeEvent.clientX - drag.x, e.nativeEvent.clientY - drag.y) > CLICK_SLOP) drag.moved = true;
  };
  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    const native = e.nativeEvent;
    // A road in hand is drawn by dragging one finger; the current end is the new start of the next drag.
    if (native.pointerType === 'touch' && touch && !forcedPan.active) {
      const at = pointedAt(e.ray, camera, size.height);
      if (at) {
        pointerAt(at.x, at.y, at.lean, at.grain);
        const now = useStore.getState();
        if (now.mode === 'build' && now.tool.type === 'scenery' && now.prop?.road) {
          e.stopPropagation();
          if (!now.tool.begun) clickTable(at.x, at.y, at.lean, at.grain);
          roadDrag.current = { id: native.pointerId, x: native.clientX, y: native.clientY, moved: false };
          if (controls) controls.enabled = false;
          (e.target as Element).setPointerCapture?.(native.pointerId);
          return;
        }
      }
    }
    presses.tell(null, e);
    if (!touch || forcedPan.active || performance.now() < forcedPan.quietUntil || !keyOf(useStore.getState())) return;
    rememberPress(native.clientX, native.clientY, e.ray);
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (performance.now() < suppressClick.current) return;
    if (presses.spent) return;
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
      const at = pointedAt(e.ray, camera, size.height);
      if (!at) return;
      const clientX = e.nativeEvent.clientX;
      const clientY = e.nativeEvent.clientY;
      if (shown && shown.key === key && Math.hypot(shown.clientX - clientX, shown.clientY - clientY) <= SAME_PLACE) {
        preview.current = null;
        pointerAt(shown.x, shown.y, shown.lean, shown.grain);
        clickTable(shown.x, shown.y, shown.lean, shown.grain);
      } else {
        preview.current = { clientX, clientY, x: at.x, y: at.y, lean: at.lean, grain: at.grain, key };
      }
      return;
    }
    const isLaying = state.tool.type === 'place' || state.tool.type === 'scenery' || state.placingTrain;
    if (e.delta <= (isLaying ? LAYING_SLOP : CLICK_SLOP)) pointed(e, clickTable);
  };

  // Let go of a road drag: commit its end; a second tap in the same place ends the road altogether.
  useEffect(() => {
    if (!touch) return;
    const finish = (event: PointerEvent): void => {
      const drag = roadDrag.current;
      if (!drag || event.pointerId !== drag.id) return;
      roadDrag.current = null;
      if (controls) controls.enabled = true;
      suppressClick.current = performance.now() + 180;
      const moved = drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > CLICK_SLOP;
      const s = useStore.getState();
      if (moved) {
        lastRoadTap.current = null;
        const p = cursor.pointer;
        if (p && s.mode === 'build' && s.tool.type === 'scenery') s.clickTable(p.x, p.y, p.lean, p.grain);
        return;
      }
      const now = performance.now();
      const last = lastRoadTap.current;
      if (last && now - last.when < 350 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < SAME_PLACE) {
        lastRoadTap.current = null;
        if (s.mode === 'build' && s.tool.type === 'scenery') s.endRoad();
      } else {
        lastRoadTap.current = { x: event.clientX, y: event.clientY, when: now };
      }
    };
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);
    return () => {
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      roadDrag.current = null;
      if (controls) controls.enabled = true;
    };
  }, [controls]);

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
