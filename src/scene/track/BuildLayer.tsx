import { type ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../app/store';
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
  const pointerAt = useStore((s) => s.pointerAt);
  const clickTable = useStore((s) => s.clickTable);
  const get = useThree((s) => s.get);

  // The mouse is followed on the plane of the table top, whatever it is over.
  const grain = (e: ThreeEvent<MouseEvent>): number => grainAt(e.camera as THREE.PerspectiveCamera, hit, get().size.height);
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.ray.intersectPlane(TABLE_TOP, hit)) pointerAt(hit.x, -hit.z, leanOf(e.ray), grain(e));
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const { tool, placingTrain } = useStore.getState();
    const slop = tool.type === 'select' && !placingTrain ? CLICK_SLOP : LAYING_SLOP;
    if (e.delta <= slop && e.ray.intersectPlane(TABLE_TOP, hit)) clickTable(hit.x, -hit.z, leanOf(e.ray), grain(e));
  };

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} onPointerMove={onPointerMove} onClick={onClick}>
        <planeGeometry args={[ROOM, ROOM]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {building && <OpenEnds />}
      <GhostPiece />
    </>
  );
}
