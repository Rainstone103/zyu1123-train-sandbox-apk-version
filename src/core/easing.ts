import { type FreePort, type Layout, type PlacedPiece, type PortRef, type SceneryItem, type Topology, buildTopology, canJoin, endsOf, nearestOnPiece, pieceTrace, portKey, portPose } from './layout';
import { whyNot } from './laying';
import { DEG, compose, normAngle, pose, seenFrom } from './math';
import { getDef } from './pieces';
import { getSceneryDef, offsetBeside, trackHitsScenery } from './scenery';
import { type Row, leastSquares } from './squares';

/**
 * Real track has a little play in every joint, and whoever builds with it
 * makes use of that: where the two ends of a line miss each other by a few
 * millimetres, all of the line is pushed a bit until they meet. This does the
 * same. Every piece may move and turn a little, and what is looked for is how
 * they have to lie for all the joints together to be strained the least.
 */

/** No joint gives way by more than this, in millimetres and in radians. */
const PLAY = 0.6;
const BEND = 1 * DEG;
/** Turning a joint strains it as much as pulling at it does with so long a lever. */
const LEVER = PLAY / BEND;
/** How hard a piece holds on to its place, compared with a joint. */
const LOOSELY = 0.02;
/** The same for one that something stands right beside. If there is too little play left between those, they have to give way as well. */
const FIRMLY = [3, 0.2];
/** What stands so near to the track that the track cannot be pushed this far is right beside it. */
const NUDGE = 1.5;
/** No piece goes further than this, and none that something stands beside further than that. */
const [FURTHEST, NOT_AWAY] = [10, 1.5];
/** Pieces that have moved by no more than this against each other cannot have got into each other's way. */
const TOGETHER = 0.5;

/** Ends that miss each other by no more than this are taken to be meant to meet. It is about half of the shortest straight, so that some straight always comes as near as this. */
const NEARLY = 10;
const NEARLY_STRAIGHT = 4 * DEG;
const SAME_HEIGHT = 0.5;
/** What a single joint takes up without anybody seeing it. */
const UNSEEN = 0.3;

type Pieces = ReadonlyMap<string, PlacedPiece>;
/** Two ends that belong together. */
type Joint = readonly [PortRef, PortRef];

/** All the pieces that hang together with these. */
function hangingOn({ pieces, joints }: Topology, from: readonly string[]): PlacedPiece[] {
  const found = new Set(from);
  for (const id of found) endsOf(pieces.get(id)!).forEach((_, port) => {
    const joined = joints.get(portKey(id, port));
    if (joined) found.add(joined.piece);
  });
  return [...found].map((id) => pieces.get(id)!);
}

const moved = (piece: PlacedPiece, dx: number, dy: number, turn = 0): PlacedPiece =>
  ({ ...piece, pose: { ...piece.pose, x: piece.pose.x + dx, y: piece.pose.y + dy, h: normAngle(piece.pose.h + turn) } });

/** Does something belong to a piece where it lies: a signal or a platform beside it, or a road that crosses it? Or is there anything else right next to it? */
function isHemmedIn(piece: PlacedPiece, scenery: Layout['scenery']): boolean {
  const { cx, cy, radius } = pieceTrace(piece);
  const near = scenery.filter(({ pose: { x, y } }) => Math.hypot(x - cx, y - cy) < radius + 250);
  const isBeside = ({ kind, pose: { x, y } }: SceneryItem): boolean => {
    const offset = offsetBeside(getDef(piece.def), getSceneryDef(kind));
    return offset !== null && nearestOnPiece(piece, x, y).dist < offset + NUDGE;
  };
  return near.some(isBeside) || (near.length > 0 && [[NUDGE, 0], [-NUDGE, 0], [0, NUDGE], [0, -NUDGE]].some(([dx, dy]) => trackHitsScenery(moved(piece, dx, dy), near)));
}

/** Where the middle of a piece is that has been moved, by its place before. */
function middleOf(now: PlacedPiece, before: PlacedPiece): { x: number; y: number } {
  const { cx, cy } = pieceTrace(before);
  const own = seenFrom(before.pose, cx, cy);
  return compose(now.pose, pose(own.x, own.y));
}

/** The same pieces, each pushed to where the joints between all of them are strained the least. `holdOf` tells how hard each of them holds on to its place. */
function pushed(pieces: readonly PlacedPiece[], joints: readonly Joint[], holdOf: (piece: PlacedPiece) => number): Pieces {
  const numbers = new Map(pieces.map(({ id }, i) => [id, i]));
  let now = [...pieces];
  // the second and the third time make up for all this being round, and not straight
  for (let round = 0; round < 3; round++) {
    const rows: Row[] = [];
    // three unknowns for each piece: how far it goes to either side, and how far it turns, measured at the end of the lever
    const arm = (i: number, x: number, y: number): [number, number] => [(x - now[i].pose.x) / LEVER, (y - now[i].pose.y) / LEVER];
    for (const [a, b] of joints) {
      const [i, j] = [numbers.get(a.piece)!, numbers.get(b.piece)!];
      const [p, q] = [portPose(now[i], a.port), portPose(now[j], b.port)];
      const [[px, py], [qx, qy]] = [arm(i, p.x, p.y), arm(j, q.x, q.y)];
      rows.push({ of: [[3 * i, 1], [3 * i + 2, -py], [3 * j, -1], [3 * j + 2, qy]], off: p.x - q.x });
      rows.push({ of: [[3 * i + 1, 1], [3 * i + 2, px], [3 * j + 1, -1], [3 * j + 2, -qx]], off: p.y - q.y });
      rows.push({ of: [[3 * i + 2, 1], [3 * j + 2, -1]], off: LEVER * normAngle(p.h - q.h + Math.PI) });
    }
    pieces.forEach((before, i) => {
      const hold = holdOf(before);
      const { cx, cy } = pieceTrace(before);
      const at = middleOf(now[i], before);
      const [ax, ay] = arm(i, at.x, at.y);
      rows.push({ of: [[3 * i, hold], [3 * i + 2, -hold * ay]], off: hold * (at.x - cx) });
      rows.push({ of: [[3 * i + 1, hold], [3 * i + 2, hold * ax]], off: hold * (at.y - cy) });
      rows.push({ of: [[3 * i + 2, hold]], off: hold * LEVER * normAngle(now[i].pose.h - before.pose.h) });
    });
    const by = leastSquares(rows, 3 * pieces.length);
    now = now.map((piece, i) => moved(piece, by[3 * i], by[3 * i + 1], by[3 * i + 2] / LEVER));
  }
  return new Map(now.map((piece) => [piece.id, piece]));
}

/** Is no joint strained by more than it can take? */
const holdsTogether = (now: Pieces, joints: readonly Joint[]): boolean =>
  joints.every(([a, b]) => {
    const [p, q] = [a, b].map(({ piece, port }) => portPose(now.get(piece)!, port));
    return Math.hypot(p.x - q.x, p.y - q.y) <= PLAY && Math.abs(normAngle(p.h - q.h + Math.PI)) <= BEND;
  });

/** Has nothing gone too far, or got into the way of something else that it was clear of before? The two pieces of the new joint may have lain on each other, and one of them, `fresh`, has not lain there at all. */
function isClear(layout: Layout, now: Pieces, firm: ReadonlySet<PlacedPiece>, joint: Joint, fresh?: string): boolean {
  const all = layout.pieces.map((before) => {
    const after = now.get(before.id) ?? before;
    const { cx, cy } = pieceTrace(before);
    const { x, y } = middleOf(after, before);
    return { before, after, dx: x - cx, dy: y - cy };
  });
  return all.every((one) => {
    if (one.before === one.after) return true;
    if (Math.hypot(one.dx, one.dy) > (firm.has(one.before) ? NOT_AWAY : FURTHEST)) return false;
    const { id } = one.before;
    const others = all.filter((other) => other !== one && (id === fresh || Math.hypot(one.dx - other.dx, one.dy - other.dy) > TOGETHER));
    const why = whyNot(one.after, { ...layout, pieces: others.map(({ after }) => after) });
    return !why || (joint.every(({ piece }) => piece !== id) && why === whyNot(one.before, { ...layout, pieces: others.map(({ before }) => before) }));
  });
}

/**
 * All the track of a layout, pushed so that these two ends are joined. Null if
 * that takes more play than there is in the joints between them, or if there is
 * no room for it. `fresh` is a piece that is only about to be laid.
 */
export function eased(layout: Layout, ends: Joint, fresh?: string): PlacedPiece[] | null {
  const topo = buildTopology(layout);
  const pieces = hangingOn(topo, ends.map(({ piece }) => piece));
  const joints: Joint[] = [ends];
  for (const { id } of pieces) endsOf(topo.pieces.get(id)!).forEach(({ ref }) => {
    const other = topo.joints.get(portKey(id, ref.port));
    // each of them is found from either side
    if (other && portKey(id, ref.port) < portKey(other.piece, other.port)) joints.push([ref, other]);
  });
  const firm = new Set(pieces.filter((piece) => piece.id !== fresh && isHemmedIn(piece, layout.scenery)));
  for (const firmly of firm.size ? FIRMLY : [LOOSELY]) {
    const now = pushed(pieces, joints, (piece) => (firm.has(piece) ? firmly : LOOSELY));
    if (holdsTogether(now, joints) && isClear(layout, now, firm, ends, fresh)) return layout.pieces.map((piece) => now.get(piece.id) ?? piece);
  }
  return null;
}

/** How far two ends miss each other that are surely meant to meet. Null if they are not, or if nobody sees that they do. */
export function missBy(a: FreePort, b: FreePort): number | null {
  const gap = Math.hypot(a.pose.x - b.pose.x, a.pose.y - b.pose.y);
  const askew = Math.abs(normAngle(a.pose.h - b.pose.h + Math.PI));
  if (a.ref.piece === b.ref.piece || gap > NEARLY || askew > NEARLY_STRAIGHT || Math.abs(a.pose.z - b.pose.z) > SAME_HEIGHT) return null;
  return gap > UNSEEN || askew * LEVER > UNSEEN ? gap : null;
}

/** What becomes of a piece whose far end does not quite meet the open end that it leads to. */
export interface Closing {
  /** How far they miss each other. Less than a millimetre is as good as joined. */
  gap: number;
  /** All the track, with this piece in it, once it has been pushed until they meet. Null if there is not so much play in it. */
  pieces: PlacedPiece[] | null;
}

/** The same for a piece that is about to be laid. Null if there is no such end, or if they meet as they are. */
export function closing(piece: PlacedPiece, layout: Layout, { freePorts }: Topology): Closing | null {
  const misses = endsOf(piece).flatMap((mine) => freePorts.flatMap((other) => {
    const gap = missBy(mine, other);
    return gap === null ? [] : [{ ends: [mine.ref, other.ref] as const, gap, joined: canJoin(mine, other) }];
  }));
  if (!misses.length) return null;
  let pieces: PlacedPiece[] | null = null;
  let left = 0;
  // the nearest first: the two tracks of a double line are both there once one of them is
  for (const { ends, gap, joined } of misses.sort((a, b) => a.gap - b.gap)) {
    const next = eased({ ...layout, pieces: pieces ?? [...layout.pieces, piece] }, ends, piece.id);
    if (next) pieces = next;
    else if (!joined) left = Math.max(left, gap);
  }
  return { gap: left || misses[misses.length - 1].gap, pieces };
}
