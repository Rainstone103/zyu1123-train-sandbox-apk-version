import { type Bed, PIECES, type PieceDef, canSlope, isSteel, tightestOf } from '../../core/pieces';
import { SIGNALS, type SignalLabel } from '../labels';

/** Where each part of the track lies in the box, and the signals beside it. The rest of the scenery is in labels.ts. */

/** A heading and what is under it. `note` says what it is for, or what to look out for. */
interface Group {
  title: string;
  note?: string;
  parts: PieceDef[];
  signals?: readonly SignalLabel[];
}

/** Sleepers of wood, sleepers of concrete, or slabs. */
export type Lying = 'wood' | 'pc' | 'slab';
export const LYING: Record<Lying, string> = { wood: '木枕', pc: 'PC 枕', slab: '板式' };

export interface Shelf {
  id: string;
  name: string;
  /** What its track may lie on, if that is to be chosen. */
  beds?: readonly Lying[];
  groups(on: Lying): Group[];
}

/** Every part there is, but of those that differ only in their colour the first. */
const PARTS = PIECES.filter((def) => !def.like);

const all = (want: (def: PieceDef) => boolean): PieceDef[] => PARTS.filter(want);
const named = (...ids: string[]): PieceDef[] => ids.map((id) => PARTS.find((def) => def.id === id)!);

const isStreet = (bed?: Bed): boolean => bed === 'paved' || bed === 'setts' || bed === 'lawn';
/** Track that lies on the table by itself, on such a bed. */
const plain = ({ frame, bed, kind }: PieceDef, on: Lying): boolean => !frame && kind !== 'turnout' && kind !== 'crossing' && (bed ?? 'wood') === on;

/** On anything tighter there is no way through for a car of 20 m. */
const SMALL = 200;
const isSmall = (def: PieceDef): boolean => tightestOf(def) < SMALL;
const ONLY_SHORT = '只有短车能过';

export const SHELVES: readonly Shelf[] = [
  {
    id: 'usual',
    name: '常用',
    groups: () => [
      { title: '铺一圈', parts: named('S280', 'S140', 'S70', 'C317-45', 'C280-45') },
      { title: '分岔', parts: named('PL541-15', 'PR541-15', 'C541-15', 'E70') },
      { title: '跨过去，穿过去', parts: named('HS280', 'HC317-45', 'TB280', 'TN280') },
    ],
  },
  {
    id: 'straight',
    name: '直线',
    beds: ['wood', 'pc', 'slab'],
    groups: (on) => [
      { title: '直线', parts: all((def) => def.kind === 'straight' && plain(def, on)) },
      { title: '尽头', parts: all((def) => def.kind === 'stop' && plain(def, on)) },
    ],
  },
  {
    id: 'curve',
    name: '曲线',
    beds: ['wood', 'pc'],
    groups: (on) => {
      const curves = all((def) => def.kind === 'curve' && plain(def, on));
      return [
        { title: '大弯', parts: curves.filter(({ radius = 0 }) => radius > 500) },
        { title: '普通弯', parts: curves.filter((def) => !isSmall(def) && (def.radius ?? 0) < 500) },
        { title: '小弯', note: ONLY_SHORT, parts: curves.filter(isSmall) },
      ];
    },
  },
  {
    id: 'points',
    name: '道岔',
    groups: () => {
      const points = all(({ kind }) => kind === 'turnout');
      return [
        { title: '普通道岔', parts: points.filter((def) => !def.form && !isSmall(def)) },
        { title: '小道岔', note: ONLY_SHORT, parts: points.filter((def) => !def.form && isSmall(def)) },
        { title: '特殊道岔', parts: points.filter(({ form }) => form) },
        { title: '交叉', note: '两条线互不相通', parts: all(({ kind, bed }) => kind === 'crossing' && !isStreet(bed)) },
      ];
    },
  },
  {
    id: 'double',
    name: '复线',
    beds: ['pc', 'slab'],
    groups: (on) => [{ title: '复线', note: '两条线铺在一块路基上', parts: all((def) => def.kind === 'double' && plain(def, on)) }],
  },
  {
    id: 'street',
    name: '街道',
    groups: () => {
      const street = all(({ bed }) => isStreet(bed));
      return [
        { title: '路面直线和交叉', parts: street.filter(({ kind }) => kind !== 'curve') },
        { title: '路面曲线', note: ONLY_SHORT, parts: street.filter(({ kind }) => kind === 'curve') },
      ];
    },
  },
  {
    id: 'viaduct',
    name: '高架',
    groups: () => {
      const raised = all(({ frame }) => frame === 'viaduct');
      return [
        { title: '单线', note: '立在 55 mm 高的桥墩上', parts: raised.filter(({ kind }) => kind !== 'double') },
        { title: '复线', parts: raised.filter(({ kind, bed }) => kind === 'double' && bed === 'pc') },
        { title: '板式复线', parts: raised.filter(({ bed }) => bed === 'slab') },
      ];
    },
  },
  {
    id: 'bridge',
    name: '桥',
    groups: () => {
      const steel = all(isSteel);
      const under = '下面能过车';
      const isTruss = ({ frame }: PieceDef): boolean => frame === 'truss' || frame === 'bowed' || frame === 'pony';
      return [
        { title: '桁架桥', note: under, parts: steel.filter(isTruss) },
        { title: '板梁桥', note: under, parts: steel.filter((def) => !isTruss(def) && !def.depth) },
        { title: '上承桁架和拱桥', note: '桥下矮', parts: all(({ depth, legs }) => !!(depth || legs)) },
      ];
    },
  },
  {
    id: 'tunnel',
    name: '隧道',
    groups: () => {
      const tunnels = all(({ frame }) => frame === 'tunnel');
      return [
        { title: '单线', note: '穿过一座小山', parts: tunnels.filter(({ kind }) => kind !== 'double') },
        { title: '复线', note: '两线同洞', parts: tunnels.filter(({ kind }) => kind === 'double') },
      ];
    },
  },
  {
    id: 'signal',
    name: '信号',
    groups: () => [{ title: '信号机', note: '立在线路左边', parts: [], signals: SIGNALS }],
  },
];

/** What a shelf shows for such a bed, or for the next best one if it has no such track. */
export const bedOn = ({ beds }: Shelf, wanted: Lying): Lying | null => (beds ? (beds.includes(wanted) ? wanted : beds.find((on) => on === 'pc') ?? beds[0]) : null);

/** The groups of a shelf that have anything in them. */
export const contents = (shelf: Shelf, wanted: Lying): Group[] => shelf.groups(bedOn(shelf, wanted) ?? 'wood').filter(({ parts, signals }) => parts.length || signals);

/** Can any of its track be laid on a slope? */
export const slopes = (groups: readonly Group[]): boolean => groups.some(({ parts }) => parts.some(canSlope));

/** The same part in its other colours, with itself at the head of them. */
export const coloursOf = (def: PieceDef): PieceDef[] => PIECES.filter(({ id, like }) => id === def.id || like === def.id);
