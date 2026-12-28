import { TOP_STEP, partsUsed, stepOf } from '../../core/inventory';
import { type Layout, type PlacedPiece, isSignal } from '../../core/layout';
import type { Pose } from '../../core/math';
import { getDef } from '../../core/pieces';
import { type Pier, piersUnder } from '../../core/piers';
import { PIERS, SIGNAL_BOXES, WITH_PIERS, WITH_TRACK, inBox } from './boxes';

/** What to buy to build a layout with real parts. */

/** A box by its number: what is wanted out of it, and how many such boxes that takes. */
export interface Line {
  no: string;
  /** How many of each part that is in it. What is no track goes by the number of the box. */
  wanted: { part: string; count: number }[];
  /** So many of them lie in other boxes on the list, which have these numbers. */
  given: number;
  from: string[];
  boxes: number;
  /** Which pieces of track on the table it is about, or else where the things stand. */
  pieces: string[];
  spots: Pose[];
}

export interface Order {
  track: Line[];
  piers: Line[];
  signals: Line[];
}

const line = (no: string, boxes: number, rest: Partial<Line> & Pick<Line, 'wanted'>): Line => ({ no, given: 0, from: [], pieces: [], spots: [], ...rest, boxes });

const numberOf = (part: string): string => getDef(part).model!.no;

/** The track, a line for every number. Some boxes have parts of more than one length in them. */
function trackLines(pieces: readonly PlacedPiece[]): Line[] {
  const used = partsUsed(pieces);
  /** The crossings and the points that a part comes with, and how many of it. */
  const beside = (part: string): { no: string; count: number }[] =>
    used.flatMap((other) => {
      const no = numberOf(other.part);
      const each = WITH_TRACK[no]?.[part];
      return each ? [{ no, count: each * other.count }] : [];
    });
  const lines = new Map<string, Line>();
  for (const { part, count, pieces: own } of used) {
    const no = numberOf(part);
    const others = beside(part);
    const given = Math.min(count, others.reduce((sum, other) => sum + other.count, 0));
    const boxes = Math.ceil((count - given) / inBox(no, part));
    const found = lines.get(no) ?? line(no, 0, { wanted: [] });
    lines.set(no, line(no, Math.max(boxes, found.boxes), {
      wanted: [...found.wanted, { part, count }],
      given: found.given + given,
      from: [...new Set([...found.from, ...others.map((other) => other.no)])],
      pieces: [...found.pieces, ...own],
    }));
  }
  return [...lines.values()];
}

/** The bridges for one track, or for two, that have piers with them, and how many of the highest these are. */
function withBridges(track: readonly Line[], two: boolean): { from: string[]; count: number } {
  const those = track.filter(({ no, wanted: [{ part }] }) => WITH_PIERS.has(no) && (getDef(part).kind === 'double') === two);
  return { from: those.map(({ no }) => no), count: those.reduce((sum, { wanted: [{ count }] }) => sum + 2 * count, 0) };
}

/** So many boxes with a pier of each height it takes for the slopes. */
function boxesOfSlope(piers: readonly Pier[], no: string): number {
  const ofStep = new Map<number, number>();
  for (const pier of piers) ofStep.set(stepOf(pier), (ofStep.get(stepOf(pier)) ?? 0) + 1);
  return Math.ceil(Math.max(0, ...ofStep.values()) / inBox(no, no));
}

/** A line for some of the piers, which all stand on the table. */
const ofPiers = (no: string, piers: readonly Pier[], boxes: number, rest: Partial<Line> = {}): Line[] =>
  piers.length ? [line(no, boxes, { wanted: [{ part: no, count: piers.length }], spots: piers.map((pier) => ({ ...pier, z: 0 })), ...rest })] : [];

/** Those that are all alike, `given` of which are in other boxes. */
const alike = (no: string, piers: readonly Pier[], given = 0, from: string[] = []): Line[] =>
  ofPiers(no, piers, Math.ceil((piers.length - given) / inBox(no, no)), { given, from: given ? from : [] });

function pierLines(pieces: readonly PlacedPiece[], track: readonly Line[]): Line[] {
  const all = piersUnder(pieces);
  const [one, two] = [all.filter(({ form }) => form !== 'wide'), all.filter(({ form }) => form === 'wide')];
  const isTop = (pier: Pier): boolean => stepOf(pier) === TOP_STEP;

  const steps = one.filter((pier) => stepOf(pier) === 1);
  const slope = one.filter((pier) => !isTop(pier) && stepOf(pier) > 1);
  const top = one.filter(isTop);
  const slopes = boxesOfSlope(slope, PIERS.one.slope);
  // those of a bridge stand under it, and nowhere else; in a set for slopes there is one as high as a viaduct as well
  const [bridges, wideBridges] = [withBridges(track, false), withBridges(track, true)];
  const underBridges = Math.min(top.filter(({ form }) => form !== 'post').length, bridges.count);
  const fromSlopes = Math.min(top.length - underBridges, slopes * inBox(PIERS.one.slope, PIERS.one.slope));

  const lowTwo = two.filter((pier) => !isTop(pier));
  const topTwo = two.filter(isTop);
  return [
    ...alike(PIERS.one.step, steps),
    ...ofPiers(PIERS.one.slope, slope, slopes),
    ...alike(PIERS.one.top, top, underBridges + fromSlopes, [...(underBridges ? bridges.from : []), ...(fromSlopes ? [PIERS.one.slope] : [])]),
    ...ofPiers(PIERS.two.slope, lowTwo, boxesOfSlope(lowTwo, PIERS.two.slope)),
    ...alike(PIERS.two.top, topTwo, Math.min(topTwo.length, wideBridges.count), wideBridges.from),
  ];
}

/** Everything that a layout takes, apart from the scenery and from what makes it run. */
export function orderFor({ pieces, scenery }: Pick<Layout, 'pieces' | 'scenery'>): Order {
  const track = trackLines(pieces);
  const signals = Object.entries(SIGNAL_BOXES).flatMap(([kind, no]) => {
    const those = scenery.filter((item) => isSignal(item) && item.kind === kind);
    return those.length ? [line(no, Math.ceil(those.length / inBox(no, no)), { wanted: [{ part: no, count: those.length }], spots: those.map(({ pose }) => pose) })] : [];
  });
  return { track, piers: pierLines(pieces, track), signals };
}

/** How many boxes that is. */
export const boxesOf = (lines: readonly Line[]): number => lines.reduce((sum, { boxes }) => sum + boxes, 0);
