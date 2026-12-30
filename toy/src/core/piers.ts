import { type PlacedPiece, type Trace, portPose } from './layout';
import type { Pose } from './math';
import { type PieceDef, getDef, isSteel } from './pieces';

/** What stands under a line that lies above the table. */

/**
 * The sorts there are: a `post` with a cap of concrete under plain track and
 * under viaducts, a round-ended one of stone (`oval`) or of `brick` under a
 * bridge, and a `wide` one with a head like a hammer under two tracks. A
 * bridge of arches stands on legs of its `own`, and nothing is put there.
 */
export type PierForm = 'post' | 'oval' | 'brick' | 'wide' | 'own';

/** A pier, at the end of the piece it stands under and facing out of that. */
export interface Pier extends Pose {
  form: PierForm;
  /** How far below the bed of the track it ends, because what lies on it is so deep. */
  seat: number;
  /** A truss that hangs below its track stands on a ledge so far down, on the side that the pier faces away from. */
  ledge?: number;
  /** How near to its middle a lower track may pass. */
  clear: number;
}

/** Lower than this an end needs nothing under it but the table. */
const LOWEST_PIER = 2;
/** Piers nearer to each other than this would stand in each other's way: the second is left out. */
const PIER_APART = 45;
/** Half a pier, and half the widest train with a little to spare. */
const [CLEAR, CLEAR_OF_WIDE] = [20, 27];

const formOf = ({ kind, frame, tint }: PieceDef): PierForm => {
  if (kind === 'double') return 'wide';
  if (frame === 'arch') return 'own';
  if (!isSteel({ frame })) return 'post';
  return tint === 'blue' ? 'oval' : 'brick';
};

/** How far each sort of bridge reaches down below its track where it rests on a pier. */
const SEATS: Partial<Record<NonNullable<PieceDef['frame']>, number>> = { viaduct: 7, girder: 5, through: 4, trough: 3, pony: 1.9, truss: 2.4, bowed: 2.4 };
const seatOf = ({ kind, frame }: PieceDef): number => (frame ? (SEATS[frame] ?? 0) : kind === 'double' ? 7 : 0);

/** Where a piece needs a pier under it: at each of its ends that lies above the table. A bridge spans all that is between them. */
export function piersOf(piece: PlacedPiece): Pier[] {
  const def = getDef(piece.def);
  const form = formOf(def);
  const ends = def.ports.map((_, port) => portPose(piece, port)).filter(({ z }) => z >= LOWEST_PIER);
  const under = (end: Pose): Pier => ({ ...end, form, seat: seatOf(def), ledge: def.depth, clear: form === 'wide' ? CLEAR_OF_WIDE : (def.legs ?? CLEAR) });
  if (def.kind !== 'double') return ends.map(under);
  // the first two are the ends of one track, and the others those of the track beside it
  const pairs = ends.length === 4 ? [[ends[0], ends[2]], [ends[1], ends[3]]] : ends.length === 2 ? [ends] : [];
  return pairs.map(([a, b]) => under({ ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
}

/** Where a pier is wanted for several pieces, the first of these forms is the one that is put there. */
const RANK: PierForm[] = ['own', 'wide', 'oval', 'brick', 'post'];

/** Two that are wanted at the same joint made into one, which reaches as high as the higher of them. */
function shared(first: Pier, second: Pier): Pier {
  // on the high side of a pier with a ledge lies the other of the two
  const seat = first.ledge ? second.seat : second.ledge ? first.seat : Math.min(first.seat, second.seat);
  if (first.ledge && second.ledge) return { ...first, seat: first.ledge, ledge: undefined }; // both hang down
  return { ...(second.ledge ? second : first), form: first.form, clear: first.clear, seat };
}

/** All the piers on the table: one under every joint above it, and none where a short piece would put two side by side. */
export function piersUnder(pieces: Iterable<PlacedPiece>): Pier[] {
  const stood: { pier: Pier; joined: boolean }[] = [];
  const all = [...pieces].flatMap(piersOf).sort((a, b) => RANK.indexOf(a.form) - RANK.indexOf(b.form));
  for (const pier of all) {
    const near = stood.findIndex(({ pier: other }) => Math.hypot(other.x - pier.x, other.y - pier.y) < PIER_APART);
    if (near < 0) stood.push({ pier, joined: false });
    else {
      const other = stood[near];
      if (!other.joined && Math.hypot(other.pier.x - pier.x, other.pier.y - pier.y) < 1) stood[near] = { pier: shared(other.pier, pier), joined: true };
    }
  }
  // a truss that hangs down at the end of a line has nothing beside it that would need the high side of its pier
  return stood.map(({ pier, joined }) => (pier.ledge && !joined ? { ...pier, seat: pier.ledge, ledge: undefined } : pier)).filter(({ form }) => form !== 'own');
}

/** Would a pier of the one stand in the way of the other, where that passes below the top of it? */
export function pierInWay(above: PlacedPiece, below: Trace): boolean {
  if (above.pose.z < LOWEST_PIER && !getDef(above.def).rise) return false;
  return piersOf(above).some((pier) => {
    const limit = pier.clear ** 2;
    for (let i = 0; i < below.points.length; i += 2) {
      if (below.heights[i / 2] > pier.z - 10) continue;
      if ((below.points[i] - pier.x) ** 2 + (below.points[i + 1] - pier.y) ** 2 < limit) return true;
    }
    return false;
  });
}

