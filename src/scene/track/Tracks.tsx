import { useMemo } from 'react';
import { useStore } from '../../app/store';
import { getDef } from '../../core/pieces';
import { piersUnder } from '../../core/piers';
import { pointing, useCrowd } from '../crowds';
import { MAT } from '../drawing/look';
import { pierModel } from './pierModel';
import { trackModel } from './trackModel';

/** A wash over the piece of track that is picked out. */
function Marked({ id, material }: { id: string | null; material: typeof MAT.hover }) {
  const piece = useStore((s) => (id ? s.topo.pieces.get(id) : undefined));
  if (!piece) return null;
  const { x, y, z, h } = piece.pose;
  return <mesh geometry={trackModel(piece.def).shape} material={material} position={[x, z + 0.06, -y]} rotation-y={h} renderOrder={1} />;
}

/** Stripes between the rails of a set of points. Near the toe they overlap, and those for the way it is set lie on top. */
export function Points({ id }: { id: string }) {
  const piece = useStore((s) => s.topo.pieces.get(id));
  const state = useStore((s) => s.switches[id] ?? 0);
  const open = piece && getDef(piece.def).states?.[state];
  if (!open) return null;
  const { x, y, z, h } = piece.pose;
  return (
    <group position={[x, z, -y]} rotation-y={h}>
      {trackModel(piece.def).ways.map((way, i) => (
        <mesh key={i} geometry={way} material={open.includes(i) ? MAT.routeSet : MAT.routeIdle} position-y={open.includes(i) ? 0.15 : 0} />
      ))}
    </group>
  );
}

/**
 * What a click on a piece of track would act on: any piece while building with
 * nothing in hand or while putting the train down, and points while running.
 */
function active(id: string): boolean {
  const s = useStore.getState();
  if (s.drawer === 'size') return false;
  if (s.mode === 'build') return s.tool.type === 'select';
  const piece = s.topo.pieces.get(id);
  return s.placingTrain || !!(piece && getDef(piece.def).states);
}

export function Tracks() {
  const pieces = useStore((s) => s.layout.pieces);
  const selected = useStore((s) => s.selected);
  const hovered = useStore((s) => s.hovered);

  const crowd = useCrowd(useMemo(() => pieces.map(({ id, def, pose }) => ({ id, pose, model: trackModel(def).model })), [pieces]));
  // one pier under every joint that lies above the table
  const piers = useCrowd(useMemo(() => piersUnder(pieces).map((pier, i) => ({ id: `pier${i}`, pose: { ...pier, z: 0 }, model: pierModel(pier) })), [pieces]));
  const handlers = useMemo(() => pointing(crowd, active, (id, { point }) => useStore.getState().clickPiece(id, point.x, -point.z)), [crowd]);

  return (
    <>
      <primitive object={crowd.group} {...handlers} />
      <primitive object={piers.group} />
      {pieces.map((piece) => getDef(piece.def).states && <Points key={piece.id} id={piece.id} />)}
      <Marked id={selected} material={MAT.selected} />
      <Marked id={hovered === selected ? null : hovered} material={MAT.hover} />
    </>
  );
}
