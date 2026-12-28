import { PIECES, type PieceDef, getDef } from '../../core/pieces';
import { PIERS, inBox } from '../../data/tomix/boxes';
import type { Line, Order } from '../../data/tomix/order';
import { SIGNALS, TINTS, describePiece, isBridge } from '../labels';

/** The list of parts in words, for the drawer and for whoever takes it to the shop. */

/** One sort of part that is wanted out of a box. */
export interface Item {
  name: string;
  /** What the maker calls it. Nothing if that would only be its number again. */
  model?: string;
  count: number;
  def?: PieceDef;
}

export interface Row {
  line: Line;
  items: Item[];
  /** What they are counted by. */
  unit: string;
  /** What there is in a box. */
  box: string;
  /** Which of them need not be bought, because they come with something else. */
  given?: string;
}

export interface Group {
  title: string;
  rows: Row[];
}

const [ONE, TWO] = [PIERS.one, PIERS.two];
/** The piers, which nobody puts down by hand: they stand under a line by themselves. */
const PIER_NAMES: Readonly<Record<string, { name: string; model: string; box: string }>> = {
  [ONE.step]: { name: '坡脚垫块', model: 'ステップ', box: '2 个一盒' },
  [ONE.slope]: { name: '坡道桥墩', model: 'P1–P10', box: '一盒两套，一套从矮到高 10 个' },
  [ONE.top]: { name: '高架桥墩', model: 'P10', box: '8 个一盒，高 55 mm' },
  [TWO.slope]: { name: '复线坡道桥墩', model: 'DS–D9', box: '一盒一套，从矮到高 10 个' },
  [TWO.top]: { name: '复线高架桥墩', model: '複線PC橋脚', box: '4 个一盒，高 55 mm' },
};

/** The parts that lie in the box with a number, or in one of several such boxes. */
const sortsIn = (no: string): string[] => PIECES.filter(({ model, takes }) => model?.no === no && !takes).map(({ id }) => id);

const DIGITS = ['', '一', '两', '三', '四'];

function boxOf(no: string, unit: string): string {
  const counts = sortsIn(no).map((part) => inBox(no, part));
  if (counts.length < 2) return `${inBox(no, no)} ${unit}一盒`;
  const alike = counts.every((count) => count === counts[0]);
  return `${DIGITS[counts.length]}种在一盒里，${alike ? `各 ${counts[0]} ${unit}` : `一共 ${counts.reduce((a, b) => a + b, 0)} ${unit}`}`;
}

const isStreet = ({ bed }: PieceDef): boolean => bed === 'paved' || bed === 'setts' || bed === 'lawn';

/** Under which heading a part of the track is listed. */
function titleOf(def: PieceDef): string {
  if (isBridge(def.frame)) return '桥';
  if (def.frame === 'viaduct') return '高架';
  if (isStreet(def)) return '街道';
  switch (def.kind) {
    case 'double':
      return '复线';
    case 'curve':
      return '曲线';
    case 'turnout':
    case 'crossing':
      return '道岔和交叉';
    default:
      return '直线和车挡';
  }
}
const TITLES = ['直线和车挡', '曲线', '道岔和交叉', '复线', '街道', '高架', '桥', '桥墩', '信号机'];

function trackItem({ part, count }: Line['wanted'][number]): Item {
  const def = getDef(part);
  const { name, model } = describePiece(def);
  return { def, count, name: def.tint ? `${name}（${TINTS[def.tint]}）` : name, model: isBridge(def.frame) ? undefined : model };
}

const row = (line: Line, items: Item[], unit: string, box: string): Row => ({
  line, items, unit, box, ...(line.given && { given: `${line.given} ${unit}随 ${line.from.join('、')} 附送` }),
});

/** The whole order under its headings, those left out that have nothing under them. */
export function groupsOf({ track, piers, signals }: Order): Group[] {
  const rows = [
    ...track.map((line) => {
      const def = getDef(line.wanted[0].part);
      const unit = isBridge(def.frame) ? '座' : '块';
      return { title: titleOf(def), row: row(line, line.wanted.map(trackItem), unit, boxOf(line.no, unit)) };
    }),
    ...piers.map((line) => {
      const { box, ...label } = PIER_NAMES[line.no];
      return { title: '桥墩', row: row(line, [{ ...label, count: line.wanted[0].count }], '个', box) };
    }),
    ...signals.map((line) => {
      const { name } = SIGNALS.find(({ model }) => model === line.no)!;
      return { title: '信号机', row: row(line, [{ name, count: line.wanted[0].count }], '架', boxOf(line.no, '架')) };
    }),
  ];
  return TITLES.map((title) => ({ title, rows: rows.filter((one) => one.title === title).map((one) => one.row) })).filter((group) => group.rows.length);
}

/** How many of its parts a line is about. */
const countOf = ({ items }: Row): number => items.reduce((sum, { count }) => sum + count, 0);

/** What is wanted out of one box, in one line. Where that is more than one sort it says how many of each. */
const named = ({ items }: Row): string =>
  items.map(({ name, model, count }) => `${name}${model ? `（${model}）` : ' '}${items.length > 1 ? `×${count}` : ''}`.trim()).join('、');

/** Where the numbers come from, and what they leave out. */
export const SOURCE = '每盒几件照 TOMIX 官网 2026 年 12 月的资料，停产、改版的以店里为准。';
export const LEFT_OUT = '电源、接线、扳道岔的开关，还有房子和树，都没算在里面。';

/** The list as a few lines of text, to be sent to somebody. */
export function asText(groups: readonly Group[], title: string, boxes: number): string {
  const lines = groups.flatMap(({ title: heading, rows }) => [
    '', `【${heading}】`, ...rows.map((r) => `${r.line.no} ${named(r)}：${r.line.boxes ? `${r.line.boxes} 盒` : '不用买'}（用 ${countOf(r)} ${r.unit}${r.given ? `，${r.given}` : ''}）`),
  ]);
  return [`${title}：照着搭要买的 TOMIX 零件，共 ${boxes} 盒`, ...lines, '', SOURCE, LEFT_OUT].join('\n');
}

/** The list as a table that other programs open. */
export function asTable(groups: readonly Group[]): string {
  const cell = (text: string | number): string => (/[",\n]/.test(`${text}`) ? `"${`${text}`.replaceAll('"', '""')}"` : `${text}`);
  const rows = groups.flatMap(({ title, rows: those }) => those.map((r) => [title, r.line.no, named(r), countOf(r), r.line.given, r.box, r.line.boxes]));
  return [['类别', '品番', '零件', '用到', '其中附送', '每盒', '要买几盒'], ...rows].map((line) => line.map(cell).join(',')).join('\r\n');
}
