import { bar, box, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, slabUp, underneath } from '../../kit';
import { JAPAN, lashed, underCanvas } from '../../loads/army';
import { rails } from '../../loads/steel';
import { logs } from '../../loads/timber';
import { WHITE, notes } from './lettering';

/** Flat wagons. */

/** チキ5500, which carries rails to where they are to be laid. They lie on yellow stands, and go on over the next wagon. */
const LONG = { length: 117.6, half: 8.6, deck: 6.9 };
const GREEN = '#6f9a7c';

export function railWagon(): Car {
  const { length: L, half: hz, deck } = LONG;
  const half = new Half(L);
  const steel = paint(GREEN);
  // the sills are deepest between the bogies
  const sill: [number, number][] = [[-L / 2, deck], [-L / 2, 5.1], [-34, 5.1], [-24, 2.9], [24, 2.9], [34, 5.1], [L / 2, 5.1], [L / 2, deck]];
  half.add(steel, slabUp(sill, 0.35, hz - 0.35));
  half.wall(L / 2 - 23, L / 2 + 23, 3.1, deck - 0.2, hz + 0.03, (pen) => {
    pen.fill(0, pen.width, pen.low, deck, GREEN);
    pen.modelling(0.14);
    pen.text('チキ5515', 9, 5.3, 1.35, WHITE);
    pen.text('レール輸送専用', 9, 3.9, 0.85, WHITE);
    notes(pen, ['荷重 40t', '自重 20.5t'], 24, 5.3, 0.8, 1.3);
    pen.text('突放禁止', 37, 4.8, 1.3, WHITE);
  });
  for (const u of [3, 10, 17, 24, L - 24, L - 17, L - 10, L - 3]) half.plate(steel, u - 0.25, u + 0.25, 5.1, deck, hz, hz + 0.35);

  const kit = half.whole();
  kit.add(paint('#a89a80', 'planks'), box(L - 0.6, 0.4, 2 * hz - 0.8, 0, deck, 0));
  kit.add(steel, box(L - 4, 3.2, 3.4, 0, 5.3, 0));
  const stand = paint('#d3a545');
  for (const x of [-52, -26, 0, 26, 52]) {
    kit.add(stand, box(1.6, 0.9, 16, x, deck + 0.6, 0));
    for (const s of [-1, 1]) {
      kit.add(stand, box(1.5, 6.6, 1.3, x, deck + 3.5, s * 6.9), box(2.6, 0.7, 2.2, x, deck + 1.2, s * 7), rod(0.4, 0.9, 'y', x, deck + 7.2, s * 6.9, 8));
      for (const d of [-1, 1]) kit.add(stand, bar([x + d * 2.2, deck + 0.4, s * 7.4], [x + d * 0.5, deck + 4.8, s * 7], 0.55));
    }
    kit.add(stand, box(0.7, 0.6, 14.4, x, deck + 6.5, 0));
  }
  rails(kit, L + 4.4, deck + 1.05, 3, 8, 11.4);
  for (const s of [-1, 1]) kit.add(steel, box(0.7, 2.2, 2 * hz, s * (L / 2 - 0.35), 5.8, 0));
  underneath(kit, L, 0, 4.4);
  return kit;
}

/** チキ7000, a flat wagon with stakes along its sides that can be taken out. */
const FLAT = { length: 93.3, half: 8.3, deck: 7.1 };
const BLACK = '#5a5650';

/** The wagon by itself. Its deck is `FLAT.deck` high. */
function flat(stakes: number): Car {
  const { length: L, half: hz, deck } = FLAT;
  const half = new Half(L);
  const steel = paint(BLACK);
  half.plate(steel, 0, L, 5, deck, hz - 0.5, hz);
  half.wall(0.4, L - 0.4, 5.1, deck - 0.1, hz + 0.03, (pen) => {
    pen.fill(0, pen.width, 5, deck, BLACK);
    // each of them between two of the posts
    pen.text('チキ7119', pen.width / 2, 6.1, 1.35, WHITE);
    pen.text('荷重 35t　自重 18.6t', 18.2, 6.1, 0.68, WHITE);
    pen.text('形式チキ7000', pen.width - 8.9, 6.1, 0.72, WHITE);
    notes(pen, ['積 4.0', '空 1.6'], pen.width / 2 + 8.4, 6.4, 0.55, 0.65);
  });
  const posts = Array.from({ length: 10 }, (_, i) => 4.65 + i * ((L - 9.3) / 9));
  for (const u of posts) {
    half.plate(steel, u - 0.6, u + 0.6, 5.5, deck - 0.3, hz, hz + 0.6);
    if (stakes) half.plate(steel, u - 0.35, u + 0.35, deck - 0.3, deck + stakes, hz - 0.45, hz + 0.35);
  }
  const kit = half.whole();
  kit.add(paint('#a08f78', 'planks'), box(L - 0.4, 0.4, 2 * hz - 0.8, 0, deck - 0.1, 0));
  for (const s of [-1, 1]) {
    kit.add(steel, box(0.8, 2.5, 2 * hz, s * (L / 2 - 0.4), 5.85, 0));
    kit.add(paint('#e7dfcb'), bar([s * (L / 2 - 1.5), 2, s * (hz - 0.4)], [s * (L / 2 - 1.5), 5, s * (hz - 0.4)], 0.45));
  }
  kit.add(paint(shade(BLACK, 1.15)), box(46, 3.5, 0.9, 0, 5.15, 3.4), box(46, 3.5, 0.9, 0, 5.15, -3.4));
  kit.add(M.brass, rod(1.2, 0.3, 'z', 24, 3.8, hz - 0.2, 16));
  underneath(kit, L, 5, 4.7);
  return kit;
}

/** What it carries for the army. */
const ARMY: Record<string, (kit: Car, deck: number) => void> = {
  tank: (kit, deck) => {
    lashed(kit, 'tank61', 16, deck, 42, 18.6);
    lashed(kit, 'jeepJapan', -29, deck, 23, 10.8);
  },
  carrier: (kit, deck) => {
    lashed(kit, 'carrier96', 22, deck, 45, 16);
    lashed(kit, 'carrier96', -23.6, deck, 45, 16);
  },
  lorry: (kit, deck) => {
    lashed(kit, 'lorryJapan', 21, deck, 47, 15.6);
    lashed(kit, 'howitzerJapan', -22, deck, 14, 14);
  },
  stores: (kit, deck) => {
    const cloth = paint(JAPAN.canvas);
    underCanvas(kit, 3, 43, 7.2, deck, [9.5, 9.5, 12.4], cloth);
    underCanvas(kit, -43, -2, 7.2, deck, [12.4, 12.4, 8, 10.6], cloth);
  },
};

export function armyWagon(load: string): Car {
  const kit = flat(0);
  ARMY[load](kit, FLAT.deck + 0.1);
  return kit;
}

export function timberWagon(): Car {
  const kit = flat(12.4);
  for (const x of [-23, 23]) {
    logs(kit, x, FLAT.deck + 0.9, 42, 15.2, 4);
    for (const d of [-13, 13]) kit.add(M.dark, box(1.4, 0.9, 15.6, x + d, FLAT.deck + 0.5, 0));
  }
  return kit;
}
