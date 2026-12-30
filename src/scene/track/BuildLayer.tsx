import { type ThreeEvent, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { type State, useStore } from '../../app/store';
import { portPose } from '../../core/layout';
import { piersUnder } from '../../core/piers';
import { grainAt } from '../camera/framing';
import { CLICK_SLOP, LAYING_SLOP } from '../crowds';
import { MAT } from '../drawing/look';
import { pierModel } from './pierModel';
import { trackModel } from './trackModel';

/** The mouse is followed this far, which is well past the edges of the largest table. */
const ROOM = 16000;
const TABLE_TOP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();

/** How far from where it meets the table a line of sight passes, for every millimetre above the table. */
const leanOf = ({ direction }: THREE.Ray): { x: number; y: number } => ({ x: direction.x / direction.y, y: -direction.z / direction.y });
const OPEN_END = new THREE.RingGeometry(6.5, 9.6, 32);

/** How near a second tap has to be to the first one, in CSS pixels, to put down what the first showed. */
const SAME_PLACE = 32;

/** In the Android shell the mouse cannot hover either: every map tap is only the preview first. */
const android = typeof (globalThis as { AndroidBridge?: unknown }).AndroidBridge !== 'undefined';

/** What is in hand, so that a preview does not carry over to another piece. */
function keyOf(s: State): string {
  if (s.mode !== 'build') return '';
  if (s.tool.type === 'place') return `place:${s.tool.def}`;
  if (s.tool.type === 'scenery') return `scenery:${s.tool.kind}`;
  return '';
}

/** A marker at every end that has nothing joined to it yet. */
function OpenEnds() {
  const free = useStore((s) => s.topo.freePorts);
  return (
    <>
      {free.map(({ ref, pose }) => (
        <mesh
          key={`${ref.piece}:${ref.port}`}
          geometry={OPEN_END}
          material={MAT.openEnd}
          position={[pose.x, pose.z + 0.4, -pose.y]}
          rotation-x={-Math.PI / 2}
        />
      ))}
    </>
  );
}

/** A pier this near to the end that is joined is there already, under the piece that it is joined to. */
const JOINED = 30;

/** The piece being held, shown where a click would put it, with the piers that would stand under it. */
function GhostPiece() {
  const ghost = useStore((s) => s.ghost);
  const port = useStore((s) => (s.tool.type === 'place' ? s.tool.port : 0));
  if (!ghost) return null;
  const { piece, snapped, blocked } = ghost;
  const material = blocked ? MAT.ghostBlocked : snapped ? MAT.ghostSnapped : MAT.ghostFree;
  const { x, y, z, h } = piece.pose;
  const joint = portPose(piece, port);
  const piers = piersUnder([piece]).filter((pier) => !snapped || Math.hypot(pier.x - joint.x, pier.y - joint.y) > JOINED);
  return (
    <>
      <mesh geometry={trackModel(piece.def).shape} material={material} position={[x, z + 0.5, -y]} rotation-y={h} />
      {piers.map((pier, i) => (
        <mesh key={i} geometry={pierModel(pier).geometry} material={material} position={[pier.x, 0, -pier.y]} rotation-y={pier.h} />
      ))}
    </>
  );
}

/** Everything that turns the mouse into track on the table. */
export function BuildLayer() {
  const building = useStore((s) => s.mode === 'build');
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
  const preview = useRef<{ clientX: number; clientY: number; key: string } | null>(null);

  useEffect(() => {
    preview.current = null;
  }, [toolKey]);

  // The mouse is followed on the plane of the table top, whatever it is over.
  const grain = (e: ThreeEvent<MouseEvent>): number => grainAt(e.camera as THREE.PerspectiveCamera, hit, get().size.height);
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.ray.intersectPlane(TABLE_TOP, hit)) pointerAt(hit.x, -hit.z, leanOf(e.ray), grain(e));
  };
  /** Remember where a press on the table fell, for the click that follows it. */
  const rememberPress = (clientX: number, clientY: number, ray: THREE.Ray): void => {
    if (!ray.intersectPlane(TABLE_TOP, hit)) return;
    const x = hit.x;
    const y = -hit.z;
    const lean = leanOf(ray);
    const grainSize = grainAt(camera, hit, size.height);
    pointerAt(x, y, lean, grainSize);
    lastDown.current = { clientX, clientY, x, y, lean, grain: grainSize, key: keyOf(useStore.getState()) };
  };

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    rememberPress(e.nativeEvent.clientX, e.nativeEvent.clientY, e.ray);
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const state = useStore.getState();
    const key = keyOf(state);
    if (android && key) {
      const down = lastDown.current && lastDown.current.key === key ? lastDown.current : null;
      const shown = preview.current;
      if (down) {
        // The world position is the one the ghost was made at, not a ray taken later from the click.
        if (shown && shown.key === key && Math.hypot(shown.clientX - down.clientX, shown.clientY - down.clientY) <= SAME_PLACE) {
          preview.current = null;
          clickTable(down.x, down.y, down.lean, down.grain);
        } else {
          preview.current = { clientX: down.clientX, clientY: down.clientY, key };
        }
        return;
      }
      // A click without the press we saw (an accessibility click, say): the click itself shows the place first.
      if (!e.ray.intersectPlane(TABLE_TOP, hit)) return;
      const clientX = e.nativeEvent.clientX;
      const clientY = e.nativeEvent.clientY;
      if (shown && shown.key === key && Math.hypot(shown.clientX - clientX, shown.clientY - clientY) <= SAME_PLACE) {
        preview.current = null;
        clickTable(hit.x, -hit.z, leanOf(e.ray), grain(e));
      } else {
        preview.current = { clientX, clientY, key };
      }
      return;
    }
    const slop = state.tool.type === 'select' && !state.placingTrain ? CLICK_SLOP : LAYING_SLOP;
    if (e.delta <= slop && e.ray.intersectPlane(TABLE_TOP, hit)) clickTable(hit.x, -hit.z, leanOf(e.ray), grain(e));
  };

  // A finger that goes straight down does not move first, and the event system may not pass the
  // pointer down on to what is in hand: follow it here, on the way down, before the click comes.
  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const place = (event: PointerEvent): void => {
      if (event.target !== page) return;
      ndc.set(
        (event.offsetX / size.width) * 2 - 1,
        -(event.offsetY / size.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(TABLE_TOP, hit)) return;
      const x = hit.x;
      const y = -hit.z;
      const lean = leanOf(raycaster.ray);
      const grainSize = grainAt(camera, hit, size.height);
      pointerAt(x, y, lean, grainSize);
      lastDown.current = { clientX: event.clientX, clientY: event.clientY, x, y, lean, grain: grainSize, key: keyOf(useStore.getState()) };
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
