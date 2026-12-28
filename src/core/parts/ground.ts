import { type Bed, type PieceDef, curve, double, doubleCurve, fine, stop, straight } from './kit';

/**
 * Plain track on the table. Dimensions follow the 37 mm system of TOMIX Fine
 * Track: parallel tracks sit 37 mm apart, the radii of curves step by 37 mm and
 * straights are multiples of 70 mm. The odd lengths make up for a crossing or a
 * set of points: 18.5 mm is half of the crossing at right angles, 72.5 mm is a
 * leg of the one at 30 degrees. The 605 mm curve leads out of a turnout of 541.
 */

/** The same track on another bed, which its name says at the end. */
const SUFFIX: Record<'wood' | 'pc' | 'slab', { name: string; bed?: Bed }> = {
  wood: { name: '' },
  pc: { name: '-PC', bed: 'pc' },
  slab: { name: '-SL', bed: 'slab' },
};

type Straight = readonly [length: number, no: string];
type Curve = readonly [radius: number, angle: number, no: string];

function plain(on: keyof typeof SUFFIX, straights: readonly Straight[], curves: readonly Curve[]): PieceDef[] {
  const { name: end, bed } = SUFFIX[on];
  return [
    ...straights.map(([length, no]) => straight(`S${length}${end}`, length, { bed, model: fine(`S${length}${end}`, no) })),
    ...curves.map(([radius, angle, no]) => {
      const name = `C${radius}-${angle}${end}`;
      return curve(name, radius, angle, { bed, model: fine(name, no) });
    }),
  ];
}

const WOOD = plain(
  'wood',
  [[280, '1802'], [158.5, '1806'], [140, '1801'], [99, '1805'], [72.5, '1803'], [70, '1804'], [33, '1099'], [18.5, '1099']],
  [
    [605, 10, '1870'], [541, 15, '1853'], [391, 45, '1858'], [354, 45, '1856'], [317, 45, '1852'], [280, 45, '1851'], [280, 15, '1854'], [243, 45, '1855'],
    // the small curves, for short vehicles only
    [177, 60, '1113'], [177, 30, '1113'], [140, 60, '1112'], [140, 30, '1112'], [103, 60, '1111'], [103, 30, '1111'],
  ],
);

const CONCRETE = plain(
  'pc',
  [[280, '1012'], [158.5, '1016'], [140, '1011'], [99, '1015'], [72.5, '1013'], [70, '1014']],
  [
    [605, 10, '1190'], [541, 15, '1193'], [391, 45, '1198'], [391, 15, '1865'], [354, 45, '1196'], [354, 15, '1864'],
    [317, 45, '1192'], [317, 15, '1197'], [280, 45, '1191'], [280, 15, '1194'], [243, 45, '1195'], [243, 15, '1863'],
  ],
);

const SLAB = plain('slab', [[280, '1048'], [140, '1047']], []);

const STOPS = [
  stop('E70', 70, { model: fine('E', '1421') }),
  stop('E70-PC', 70, { bed: 'pc', model: fine('E-PC', '1428') }),
];

export const SINGLE: PieceDef[] = [...WOOD, ...CONCRETE, ...SLAB, ...STOPS];

/** How far the deck of a double line, with a wall along either edge, reaches beyond the middle of its tracks. */
export const DECK_HALF = 18.2;

/**
 * Two tracks on one deck, as the fast lines have them: the walls along its
 * edges are part of it. It lies on the table as well as on piers.
 */
export const DOUBLE: PieceDef[] = (['pc', 'slab'] as const).flatMap((on) => {
  const { name: end, bed } = SUFFIX[on];
  const slab = on === 'slab';
  const straights: Straight[] = slab ? [[280, '1067'], [140, '1066']] : [[280, '1812'], [140, '1811']];
  const curves: Curve[] = slab ? [[539, 22.5, '1169'], [465, 45, '1168']] : [[465, 45, '1883'], [391, 45, '1882'], [317, 45, '1881']];
  // of these the maker has only one sort besides the slabs, so that nothing in its name says what it lies on
  const tail = slab ? end : '';
  return [
    ...straights.map(([length, no]) => double(`DS${length}${tail}`, length, { bed, half: DECK_HALF, model: fine(`DS${length}${tail}`, no) })),
    ...curves.map(([radius, angle, no]) =>
      doubleCurve(`DC${radius}-${angle}${tail}`, radius, angle, { bed, half: DECK_HALF, model: fine(`DC${radius}・${radius - 37}-${angle}${tail}`, no) }),
    ),
  ];
});
