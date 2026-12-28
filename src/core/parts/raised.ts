import { DOUBLE } from './ground';
import { type Bridge, LEVEL, type PieceDef, SPACING, type Tint, curve, double, doubleCurve, fine, straight } from './kit';

/**
 * What takes a line up and over another one, and through a hill. Viaducts and
 * bridges lie 55 mm up unless they are joined to something lower.
 */

/** A length of viaduct: the track on a concrete deck with a wall along either side, standing on piers. */
const viaduct = (def: PieceDef, no: string): PieceDef => ({
  ...def, id: `H${def.id}`, bed: 'pc', half: 13.4, frame: 'viaduct', level: LEVEL, model: fine(`H${def.id}-PC`, no),
});

export const VIADUCTS: PieceDef[] = [
  ...([[280, '1822'], [158.5, '1826'], [140, '1821'], [99, '1825']] as const).map(([length, no]) => viaduct(straight(`S${length}`, length), no)),
  ...([[541, 15, '1876'], [391, 45, '1875'], [354, 45, '1874'], [317, 45, '1872'], [280, 45, '1871'], [243, 45, '1873']] as const).map(([radius, angle, no]) =>
    viaduct(curve(`C${radius}-${angle}`, radius, angle), no),
  ),
  // the decks of double lines are the same parts as on the ground, put on piers
  ...DOUBLE.map((def): PieceDef => ({ ...def, id: `H${def.id}`, frame: 'viaduct', level: LEVEL, takes: [def.id] })),
];

/** Where a bridge comes in more than one colour, the first is the one that shows in the box. */
type Coats = readonly (readonly [tint: Tint | undefined, no: string])[];

/** A bridge with nothing under it from one end to the other, in all its colours. */
function bridge(id: string, length: number, frame: Bridge, name: string, coats: Coats, rest: Partial<PieceDef> = {}): PieceDef[] {
  const def = rest.kind === 'double' ? double(id, length) : straight(id, length);
  return coats.map(([tint, no], i) => ({
    ...def, ...rest, frame, tint, level: LEVEL, model: fine(name, no), ...(i ? { id: `${id}-${tint}`, like: id } : {}),
  }));
}

export const BRIDGES: PieceDef[] = [
  ...bridge('TB280', 280, 'truss', '単線トラス鉄橋', [['red', '3031'], ['blue', '3030'], ['green', '3033']], { half: 18.5 }),
  ...bridge('PT140', 140, 'pony', 'ポニートラス鉄橋S140', [['blue', '3249'], ['red', '3250']], { half: 18.4 }),
  ...bridge('TG140', 140, 'through', '下路式ガーダー橋S140', [['blue', '3027']], { bed: 'pc', half: 13.5 }),
  ...bridge('GB140', 140, 'girder', '上路式ガーダー橋S140', [['green', '3256'], ['red', '3255']]),
  ...bridge('GB70', 70, 'girder', '上路式ガーダー橋S70', [['red', '3273'], ['green', '3274']]),
  ...bridge('TR70', 70, 'trough', 'トラフガーダー橋S70', [['red', '3247'], ['green', '3248']]),
  ...bridge('TR35', 35, 'trough', 'トラフガーダー橋S35', [['red', '3264'], ['green', '3265']]),
  ...bridge('DT280', 280, 'decktruss', '上路式単線トラス鉄橋', [['red', '3266'], ['green', '3267']], { depth: 34 }),
  ...bridge('AR140', 140, 'arch', 'コンクリートアーチ橋S140', [[undefined, '3238']], { legs: 42 }),
  ...bridge('AR70', 70, 'arch', 'コンクリートアーチ橋S70', [[undefined, '3237']], { legs: 29 }),
  ...bridge('DTB280', 280, 'truss', '複線トラス鉄橋', [['blue', '3051'], ['green', '3052'], ['brown', '3257']], { kind: 'double', half: 23 }),
  ...bridge('DTB560', 560, 'bowed', '複線曲弦大トラス鉄橋', [['red', '3221'], ['green', '3222']], { kind: 'double', half: 23 }),
];

/** How far the hill of a tunnel reaches from the middle of its tracks: the portal of a single line is 76 mm wide. */
const HILLSIDE = 38;
const one = (...takes: string[]) => ({ frame: 'tunnel', cover: HILLSIDE, takes }) as const;
const two = (...takes: string[]) => ({ frame: 'tunnel', cover: HILLSIDE + 2, takes }) as const;

/** Tunnels through a hill of their own. TOMIX has no part for them to be like: there a hill is built by hand over plain track. */
export const TUNNELS: PieceDef[] = [
  straight('TN280', 280, one('S280')),
  straight('TN140', 140, one('S140')),
  curve('TC317-45', 317, 45, one('C317-45')),
  curve('TC280-45', 280, 45, one('C280-45')),
  double('TN280-2', 280, two('S280', 'S280')),
  double('TN140-2', 140, two('S140', 'S140')),
  doubleCurve('TC317-45-2', 280 + SPACING, 45, two('C317-45', 'C280-45')),
];
