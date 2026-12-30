import { type PieceDef, crossing, curvedTurnout, fine, scissors, slip, threeWay, turnout, wye } from './kit';

/**
 * Points and crossings. The 541-15 turnout is 140 mm long because that is how
 * far a radius of 541 mm reaches in 15 degrees; a 541-15 curve bent back the
 * other way then lands on the parallel track. The 280-30 and the small 140-30
 * branch off more sharply and are followed by curves of 280 and of 140.
 */

const HANDS = ['L', 'R'] as const;

/** The plain ones: `reach` is the straight leg. The first number is that of the left-hand one. */
const plain = (reach: number, radius: number, angle: number, numbers: readonly [string, string]): PieceDef[] =>
  HANDS.map((hand, i) => turnout(`P${hand}${radius}-${angle}`, reach, radius, angle, hand, { model: fine(`N-P${hand}${radius}-${angle}`, numbers[i]) }));

export const POINTS: PieceDef[] = [
  ...plain(140, 541, 15, ['1272', '1271']),
  ...plain(140, 280, 30, ['1274', '1273']),
  ...plain(70, 140, 30, ['1232', '1231']),
  wye('PY280-15', 280, 15, { model: fine('N-PY280-15', '1240') }),
  ...HANDS.map((hand, i) => {
    const name = `P${hand}${HANDS[1 - i]}541/280-15`;
    return threeWay(name, 140, 541, 280, 15, hand, { model: fine(`N-${name}`, ['1262', '1261'][i]) });
  }),
  ...HANDS.map((hand, i) => {
    const name = `CP${hand}317/280-45`;
    return curvedTurnout(name, 317, 280, 45, hand, { model: fine(`N-${name}`, ['1279', '1278'][i]) });
  }),
  ...HANDS.map((hand, i) => {
    const name = `PX${hand}140-15`;
    return slip(name, 140, 280, 15, hand, { model: fine(`N-${name}`, ['1246', '1245'][i]) });
  }),
  scissors('PX280', 280, { model: fine('N-PX280', '1247') }),
];

export const CROSSINGS: PieceDef[] = [
  crossing('X37-90', 37, 37, 90, 'L', { model: fine('X37-90', '1324') }),
  crossing('X72.5-30', 72.5, 72.5, 30, 'L', { model: fine('X72.5-30', '1321') }),
  ...HANDS.map((hand, i) => crossing(`X${hand}140-15`, 140, 140 / Math.cos(Math.PI / 12), 15, hand, { model: fine(`X${hand}140-15`, ['1323', '1322'][i]) })),
];
