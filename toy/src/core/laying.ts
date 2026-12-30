import { type TrackConflict, insideBoard, trackConflict } from './conflict';
import type { Layout, PlacedPiece } from './layout';
import { type PieceDef, getDef } from './pieces';
import { trackHitsScenery } from './scenery';

/** Beds that are the surface of a street, which lies on the ground. */
const STREET: readonly PieceDef['bed'][] = ['paved', 'setts', 'lawn'];

/** Is it for the ground only? A hill or a street would hang in the air if it were joined to a line above the table. */
const staysDown = ({ frame, bed }: PieceDef): boolean => frame === 'tunnel' || STREET.includes(bed);

/** Why a piece of track cannot be laid where it is. `raised`: it is for the ground only. */
export type Blocked = TrackConflict | 'outside' | 'raised' | 'scenery';

/** The same for a certain piece on such a layout, or null if it can lie there. */
export function whyNot(piece: PlacedPiece, { board, pieces, scenery }: Layout): Blocked | null {
  if (!insideBoard(piece, board)) return 'outside';
  if (staysDown(getDef(piece.def)) && piece.pose.z > 0.5) return 'raised';
  return trackConflict(piece, pieces) ?? (trackHitsScenery(piece, scenery) ? 'scenery' : null);
}
