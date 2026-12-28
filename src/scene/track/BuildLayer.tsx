import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../app/store';
import { CLICK_SLOP } from '../crowds';
import { MAT } from '../drawing/look';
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

/** The piece being held, shown where a click would put it. */
function GhostPiece() {
  const ghost = useStore((s) => s.ghost);
  if (!ghost) return null;
  const material = ghost.blocked ? MAT.ghostBlocked : ghost.snapped ? MAT.ghostSnapped : MAT.ghostFree;
  const { x, y, z, h } = ghost.piece.pose;
  return <mesh geometry={trackModel(ghost.piece.def).shape} material={material} position={[x, z + 0.5, -y]} rotation-y={h} />;
}

/** Everything that turns the mouse into track on the table. */
export function BuildLayer() {
  const building = useStore((s) => s.mode === 'build');
  const pointerAt = useStore((s) => s.pointerAt);
  const clickTable = useStore((s) => s.clickTable);

  // The mouse is followed on the plane of the table top, whatever it is over.
  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.ray.intersectPlane(TABLE_TOP, hit)) pointerAt(hit.x, -hit.z, leanOf(e.ray));
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta <= CLICK_SLOP && e.ray.intersectPlane(TABLE_TOP, hit)) clickTable(hit.x, -hit.z, leanOf(e.ray));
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
