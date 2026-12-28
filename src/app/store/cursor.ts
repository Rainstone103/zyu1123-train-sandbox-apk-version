import { type PlacedPiece, type PortRef, type SceneryItem, type Topology, nearestFreePort, snapPose } from '../../core/layout';
import { whyNot } from '../../core/laying';
import { type Pose, pose } from '../../core/math';
import { NO_PORT } from '../../core/path';
import { type PieceDef, getDef, pathAt, sloped } from '../../core/pieces';
import { getSceneryDef, loosePose, placeFor, sceneryConflict } from '../../core/scenery';
import { type Ghost, type Lean, type PropGhost, type State, isChinaHere } from './state';

/** Where the mouse is over the table, and what a click there would put down. */

/** How close the cursor must be to an open end for a piece to jump onto it. */
const SNAP_RADIUS = 42;
/** After a click the next piece is offered at the new open end until the cursor moves this far. */
export const CHAIN_SLACK = 14;

/**
 * Where the mouse is and what it has just done. It changes on every mouse
 * move and nothing renders from it directly, so it is not part of the store.
 */
export const cursor: {
  /** Where its line of sight meets the table, and how that line leans. */
  pointer: { x: number; y: number; lean: Lean } | null;
  /** Set after laying a piece: offer the next one at this open end. */
  chain: { at: { x: number; y: number }; port: PortRef } | null;
  /** Set after putting something down that leaves nothing to carry on from: show no ghost until the cursor moves. */
  holdAt: { x: number; y: number } | null;
} = { pointer: null, chain: null, holdAt: null };

/** Forget where the last thing was put down, and what there was to carry on from. */
export const dropCursor = (): void => {
  cursor.chain = cursor.holdAt = null;
};

/** The end to carry on from once a piece has been joined by `via`: straight on through a turnout or a crossing. */
export function continuationPort(def: PieceDef, via: number): number {
  const path = pathAt(def, via);
  if (!path) return NO_PORT;
  return path.a === via ? path.b : path.a;
}

function chainTarget(topo: Topology): Pose | null {
  if (!cursor.chain || !cursor.pointer) return null;
  const { at, port } = cursor.chain;
  const stillOpen = topo.freePorts.find((f) => f.ref.piece === port.piece && f.ref.port === port.port);
  if (!stillOpen || Math.hypot(cursor.pointer.x - at.x, cursor.pointer.y - at.y) > CHAIN_SLACK) {
    cursor.chain = null;
    return null;
  }
  return stillOpen.pose;
}

type Held = Pick<State, 'tool' | 'topo' | 'layout' | 'trains' | 'chosen' | 'boxed'>;

function ghostFor(s: Held): Ghost | null {
  if (s.tool.type !== 'place' || !cursor.pointer) return null;
  const { x, y, lean } = cursor.pointer;
  const chained = chainTarget(s.topo);
  const near = chained ? null : nearestFreePort(s.topo.freePorts, x, y, SNAP_RADIUS, lean);
  // joined to nothing, it lies on the table, or as high as its piers are, under where the mouse points at that height
  const level = getDef(s.tool.def).level ?? 0;
  const target = chained ?? near?.pose ?? pose(x + lean.x * level, y + lean.y * level, s.tool.rot, level);
  const def = sloped(getDef(s.tool.def), s.tool.port, s.tool.slope, target.z);
  const piece: PlacedPiece = { id: 'ghost', def: def.id, pose: snapPose(def, s.tool.port, target) };
  return { piece, snapped: !!(chained ?? near), chained: !!chained, blocked: whyNot(piece, s.layout) };
}

function propFor(s: Held): PropGhost | null {
  if (s.tool.type !== 'scenery' || !cursor.pointer) return null;
  const { rot, turn, china } = s.tool;
  const { x, y, lean } = cursor.pointer;
  const car = !!getSceneryDef(s.tool.kind).drives;
  const inChina = isChinaHere(s, x, y, car);
  const { kind, variant } = (inChina && china) || s.tool;
  const def = getSceneryDef(kind);
  // a car keeps to the right in China even if it is the same kind there as in Japan
  const fitted = placeFor(inChina && car ? { ...def, drives: 'right' } : def, s.layout, x, y, lean, turn);
  const item: SceneryItem = { id: 'ghost', kind, pose: fitted ?? loosePose(def, s.layout, x, y, rot, lean), variant };
  return { item, snapped: !!fitted, blocked: sceneryConflict(item, s.layout.pieces, s.layout.scenery, s.layout.board) };
}

/** The ghosts for whatever is being held, as store fields. */
export const ghosts = (s: Held): Pick<State, 'ghost' | 'prop'> => ({ ghost: ghostFor(s), prop: propFor(s) });
