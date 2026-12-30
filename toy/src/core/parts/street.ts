import { type Bed, type PieceDef, crossing, curve, fine, straight } from './kit';

/** Track let into a street, for trams: the paving reaches as far as the middle between two tracks 37 mm apart. */
const HALF = 18.5;

const inStreet = (bed: Bed, name: string, no: string) => ({ bed, half: HALF, model: fine(name, no) });

export const STREET: PieceDef[] = [
  ...([[140, '1793'], [70, '1792'], [47.5, '1798'], [37, '1798'], [18.5, '1798']] as const).map(([length, no]) =>
    straight(`S${length}-WT`, length, inStreet('paved', `S${length}-WT`, no)),
  ),
  straight('S70-WT-S', 70, inStreet('setts', 'S70-WT-S', '1794')),
  straight('S70-WT-G', 70, inStreet('lawn', 'S70-WT-G', '1789')),
  ...([[177, '1797'], [140, '1796'], [103, '1795']] as const).flatMap(([radius, no]) =>
    [60, 30].map((angle) => curve(`C${radius}-${angle}-WT`, radius, angle, inStreet('paved', `C${radius}-WT`, no))),
  ),
  crossing('X37-90-WT', 37, 37, 90, 'L', inStreet('paved', 'X37-90-WT', '1799')),
];
