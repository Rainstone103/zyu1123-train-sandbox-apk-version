import { type FreePort, JOIN_ANGLE, JOIN_DIST, type Layout, type PlacedPiece, type Topology, portPose, snapPose } from '../layout';
import { whyNot } from '../laying';
import { DEG, type Pose, normAngle, pose, seenFrom } from '../math';
import { GRADE, PIECES, type PieceDef, SPACING, canSlope, climbing, getDef } from '../pieces';

/** Which parts close a gap between two open ends, and which one ends a line. */

/** A piece to be laid, which has no name yet. */
export type Wanted = Omit<PlacedPiece, 'id'>;

/** A part joined by its end `via`, and the end that leads on from there. */
interface Link {
  def: PieceDef;
  via: number;
  out: number;
}

/** Up to three of them one after the other, and where they lead whoever comes along the x axis to the origin. */
interface Chain {
  links: readonly Link[];
  end: Pose;
  length: number;
  /** On which side of the line the other track of these parts lies, if they have two. */
  beside: number;
}

/** On which side of whoever leaves a piece by this end its other track lies: 1 is to the left, and 0 if it has none. */
const besideOf = ({ kind }: PieceDef, port: number): number => (kind !== 'double' ? 0 : port === 0 || port === 3 ? 1 : -1);

/** Parts of one sort go together: they have the same bed, the same deck under them if any, and as many tracks. */
type Sort = string;
const sortOf = (double: boolean, bed: PieceDef['bed'], raised: boolean): Sort => [double ? 2 : 1, bed ?? 'wood', raised ? 'viaduct' : 'ground'].join();
const ownSort = ({ kind, bed, frame }: PieceDef): Sort => sortOf(kind === 'double', bed, frame === 'viaduct');
const WOOD = sortOf(false, undefined, false);

function chainOf(links: readonly Link[]): Chain {
  let end = pose();
  let length = 0;
  for (const { def, via, out } of links) {
    end = portPose({ id: '', def: def.id, pose: snapPose(def, via, end) }, out);
    length += def.paths[out >> 1].len;
  }
  return { links, end, length, beside: -besideOf(links[0].def, links[0].via) };
}

const sameWay = (a: Pose, b: Pose): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 0.01 && Math.abs(normAngle(a.h - b.h)) < 1e-4;

/** Every way to put a plain part of one sort to the end of a line. */
function linksOf(sort: Sort): Link[] {
  const links: Link[] = [];
  for (const def of PIECES) {
    const { kind, frame, paths } = def;
    if (!['straight', 'curve', 'double'].includes(kind) || (frame && frame !== 'viaduct') || ownSort(def) !== sort) continue;
    const ways = paths.flatMap(({ a, b }): Link[] => [{ def, via: a, out: b }, { def, via: b, out: a }]).map((link) => chainOf([link]));
    // a straight is the same from either end
    links.push(...ways.filter((way, i) => !ways.slice(0, i).some((other) => other.beside === way.beside && sameWay(other.end, way.end))).map(({ links: [link] }) => link));
  }
  return links;
}

const known = new Map<Sort, ReadonlyMap<number, readonly Chain[]>>();

/** All the chains of one sort, by how many degrees they turn: any two parts, and three if they are straight. Those of the fewest parts come first. */
function chainsOf(sort: Sort): ReadonlyMap<number, readonly Chain[]> {
  let found = known.get(sort);
  if (!found) {
    const links = linksOf(sort);
    const straights = links.filter(({ def }) => !def.radius);
    const fits = (a: Link, b: Link): boolean => besideOf(a.def, a.via) === besideOf(b.def, b.via);
    const all = [
      ...links.map((a) => [a]),
      ...links.flatMap((a) => links.filter((b) => fits(a, b)).map((b) => [a, b])),
      ...straights.flatMap((a, i) => straights.slice(i).flatMap((b, j) => straights.slice(i + j).filter((c) => fits(a, b) && fits(b, c)).map((c) => [a, b, c]))),
    ];
    const byTurn = new Map<number, Chain[]>();
    for (const chain of all.map(chainOf)) {
      const turn = Math.round(chain.end.h / DEG);
      byTurn.set(turn, [...(byTurn.get(turn) ?? []), chain]);
    }
    known.set(sort, (found = byTurn));
  }
  return found;
}

/** The sorts to try between two pieces: track for two if one of them has it, then what they are themselves, and in the end what goes with everything. */
function sortsFor(a: PieceDef, b: PieceDef): Sort[] {
  const both = [a, b];
  const street = both.some(({ bed }) => bed === 'paved' || bed === 'setts' || bed === 'lawn');
  return [...new Set([
    ...both.filter(({ kind }) => kind === 'double').map(ownSort),
    ...both.map(({ bed, frame }) => sortOf(false, bed, frame === 'viaduct')),
    ...(street ? [sortOf(false, 'paved', false)] : []),
    WOOD,
  ])];
}

/** Lay a chain from an open end, all of it on one slope if it is to come out so much higher. */
function lay({ links, length }: Chain, from: Pose, gain: number): Wanted[] {
  let at = from;
  return links.map(({ def, via, out }) => {
    const laid = gain ? climbing(def, via, (gain * def.paths[out >> 1].len) / length) : def;
    const piece = { def: laid.id, pose: snapPose(laid, via, at) };
    at = portPose({ id: '', ...piece }, out);
    return piece;
  });
}

/** Can all of these be laid? */
export function goIn(wanted: readonly Wanted[], layout: Layout): boolean {
  const pieces = [...layout.pieces];
  return wanted.every((one, i) => {
    const piece = { id: `mend-${i}`, ...one };
    const fits = !whyNot(piece, { ...layout, pieces });
    pieces.push(piece);
    return fits;
  });
}

/** Joints may be as far apart as this, but a mend does not make use of all of it. */
const [NEAR, STRAIGHT_ON] = [JOIN_DIST * 0.9, JOIN_ANGLE * 0.9];
/** What two ends may differ in height without a slope between them. */
const LEVEL_WITH = 0.3;

/** The piece that an open end belongs to. */
export const defAt = ({ pieces }: Topology, { ref }: FreePort): PieceDef => getDef(pieces.get(ref.piece)!.def);

/** Is there an open end beside this one as well, where the other track of a piece for two would be? */
function openBeside({ freePorts }: Topology, { pose: { x, y, z, h } }: FreePort, side: number): boolean {
  const other = { x: x - side * SPACING * Math.sin(h), y: y + side * SPACING * Math.cos(h), z, h };
  return freePorts.some(({ pose: at }) => Math.hypot(at.x - other.x, at.y - other.y) < JOIN_DIST && Math.abs(at.z - z) < LEVEL_WITH && Math.abs(normAngle(at.h - h)) < JOIN_ANGLE);
}

/** The pieces that lead from one open end to another, as few as will do. Null if no two of them fit, nor three straight ones. */
export function between(layout: Layout, topo: Topology, a: FreePort, b: FreePort): Wanted[] | null {
  const [from, to] = [defAt(topo, a), defAt(topo, b)];
  const there = seenFrom(a.pose, b.pose.x, b.pose.y);
  const turn = normAngle(b.pose.h + Math.PI - a.pose.h);
  const gain = Math.abs(b.pose.z - a.pose.z) < LEVEL_WITH ? 0 : b.pose.z - a.pose.z;
  const degrees = Math.round(turn / DEG);
  for (const sort of sortsFor(from, to)) {
    const chains = chainsOf(sort);
    const good = [-2, -1, 0, 1, 2].flatMap((more) =>
      (chains.get(Math.round(normAngle((degrees + more) * DEG) / DEG)) ?? []).filter(
        ({ end, beside, links, length }) =>
          Math.hypot(end.x - there.x, end.y - there.y) < NEAR &&
          Math.abs(normAngle(end.h - turn)) < STRAIGHT_ON &&
          (!beside || (openBeside(topo, a, beside) && openBeside(topo, b, -beside))) &&
          (!gain || (links.every(({ def }) => canSlope(def)) && Math.abs(gain) <= GRADE * length + LEVEL_WITH)),
      ),
    );
    const off = ({ end }: Chain): number => Math.hypot(end.x - there.x, end.y - there.y);
    for (const chain of good.sort((p, q) => p.links.length - q.links.length || off(p) - off(q))) {
      const wanted = lay(chain, a.pose, gain);
      if (goIn(wanted, layout)) return wanted;
    }
  }
  return null;
}

/** Buffers for an open end, on the bed that its line has. */
export function buffersAt(topo: Topology, end: FreePort): Wanted {
  const { bed } = defAt(topo, end);
  const def = getDef(bed === 'pc' || bed === 'slab' ? 'E70-PC' : 'E70');
  return { def: def.id, pose: snapPose(def, 0, end.pose) };
}
