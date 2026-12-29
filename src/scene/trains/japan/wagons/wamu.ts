import { bar, box, pipe, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, gableAt, prism, tank, underneath } from '../../kit';
import { WHITE, notes } from './lettering';
import { sprung } from './twoAxle';

/**
 * ワム80000, a van on two axles. Its sides are doors from end to end, two that
 * slide in front of the other two, so that a fork-lift gets at any part of the load.
 */
const WAMU = { length: 59.3, half: 9.2, low: 4.65, eaves: 22.9, ridge: 24.5 };
/** Where one door ends and the next begins. */
const DOORS = [0.5, 14.9, 27.3, 40.1, 58.8];

const COATS = {
  brown: { body: '#a55c4d', number: '285709' },
  blue: { body: '#4a82b4', number: '380292' },
};

export function wamu(which: keyof typeof COATS): Car {
  const { length: L, half: hz, low, eaves, ridge } = WAMU;
  const { body, number } = COATS[which];
  const [steel, dark] = [paint(body), shade(body, 0.62)];
  const half = new Half(L);
  DOORS.slice(1).forEach((to, i) => {
    const from = DOORS[i];
    const out = i === 1 || i === 2 ? 0.45 : 0;
    half.plate(steel, from, to, low + 0.7, eaves - 0.6, hz - 0.6, hz + out - 0.02);
    half.wall(from, to, low + 0.7, eaves - 0.6, hz + out, (pen) => {
      const wide = to - from;
      pen.fill(0, wide, low, eaves, body);
      pen.modelling(0.16);
      // pressed ribs: the light falls on one flank of each and leaves the other dark
      const ribs = Math.round((wide - 1.6) / 2.05);
      const pitch = (wide - 1.6) / ribs;
      for (let r = 0; r < ribs; r++) {
        const u = 0.8 + (r + 0.5) * pitch;
        pen.round(u - 0.55, u + 0.55, low + 2, eaves - 1.7, 0.5, shade(body, 1.13));
        pen.line([[u + 0.55, low + 2.4], [u + 0.55, eaves - 2.2]], 0.16, shade(body, 0.66));
      }
      const at = (u: number): number => u - from;
      // where the two in front meet
      if (out) pen.fill(i === 1 ? wide - 0.25 : 0, i === 1 ? wide : 0.25, low, eaves, shade(body, 0.45));
      if (i === 1) {
        pen.fill(at(18.2), at(24.9), 7, 11.2, body);
        pen.text('ハワム', at(21.5), 10.4, 0.85, WHITE);
        pen.text(number, at(21.5), 9.1, 1.55, WHITE);
        notes(pen, ['積 2.2', '空 1.0'], at(22), 7.9, 0.55, 0.7);
      }
      if (i === 0) notes(pen, ['荷重 15t', '自重 10.5t'], at(2.9), 8.6, 0.7, 1.15);
      if (i === 3) {
        pen.fill(at(51.4), at(56.3), 11.5, 12.6, body);
        pen.text('形式ワム80000', at(53.8), 12, 0.65, WHITE);
        pen.fill(at(53.4), at(55), 9.4, 10.8, '#e7dfcb');
        pen.text('A1', at(53.4), 7.1, 0.7, WHITE);
      }
    });
    // the bars that shut them, and what those catch in
    if (out) for (const y of [7.6, 16.6]) half.plate(paint(dark), i === 1 ? to - 0.9 : from + 0.1, i === 1 ? to - 0.1 : from + 0.9, y - 0.45, y + 0.45, hz + out, hz + out + 0.4);
    else half.plate(paint(dark), i ? to - 1 : from + 0.2, i ? to - 0.2 : from + 1, 9.2, 10.2, hz, hz + 0.5);
  });
  half.plate(steel, 0, L, low, low + 0.75, hz - 0.6, hz + 0.55);
  half.plate(steel, 0, L, eaves - 0.65, eaves + 0.1, hz - 0.6, hz + 0.85);
  half.add(M.bright, ...pipe([[half.x(56.6), 7.6, hz], [half.x(56.6), 7.6, hz + 0.7], [half.x(56.6), 11.6, hz + 0.7], [half.x(56.6), 11.6, hz]], 0.28));
  // steps, and the lever of the brake with a white end, which a shunter treads down
  half.plate(paint('#e7dfcb'), 53.4, 53.9, 1.4, low, hz - 0.6, hz - 0.2);
  half.ladder(56.4, 58.6, 1.5, low, hz - 0.3, 2, M.bright);
  half.add(M.dark, bar([half.x(39.6), 3.3, hz - 0.8], [half.x(50), 3.9, hz - 0.8], 0.45), bar([half.x(39.6), 3.3, hz - 0.8], [half.x(39.6), 6, hz - 1.4], 0.5));
  half.add(paint('#e7dfcb'), bar([half.x(50), 3.9, hz - 0.8], [half.x(51.9), 4, hz - 0.8], 0.6));
  for (const u of [12, L - 12]) sprung(half, u, 6);

  const kit = half.whole();
  const outline: [number, number][] = [[hz, low], [hz, eaves], [0, ridge], [-hz, eaves], [-hz, low]];
  for (const s of [-1, 1]) {
    kit.add(steel, gableAt(outline.map(([z, y]): [number, number] => [-z, y]).reverse(), s * (L / 2 - 0.35), s));
    for (const z of [-hz + 0.35, hz - 0.35]) kit.add(steel, box(0.7, eaves - low, 0.9, s * (L / 2 - 0.35), (low + eaves) / 2, z));
    // lying ribs, narrower towards the top
    for (let i = 0; i < 9; i++) kit.add(steel, prism([[7.7, 6.4 + i * 1.86], [7.7, 7.2 + i * 1.86], [-7.7, 7.2 + i * 1.86], [-7.7, 6.4 + i * 1.86]].map(([z, y]) => [z, y] as const), Math.min(s * (L / 2 - 0.4), s * (L / 2 + 0.25)), Math.max(s * (L / 2 - 0.4), s * (L / 2 + 0.25))));
    kit.add(steel, box(0.9, 1.6, 2 * hz, s * (L / 2 - 0.3), low + 0.5, 0));
    kit.add(M.bright, ...pipe([[s * (L / 2 - 0.2), 7.6, s * -8.7], [s * (L / 2 + 0.7), 7.6, s * -8.7], [s * (L / 2 + 0.7), 11.6, s * -8.7], [s * (L / 2 - 0.2), 11.6, s * -8.7]], 0.28));
  }
  // the roof, with a hump over every bay
  const roof = paint(shade(body, 0.92));
  kit.add(roof, prism([[hz + 0.85, eaves], [hz + 0.85, eaves + 0.2], [0, ridge + 0.2], [-hz - 0.85, eaves + 0.2], [-hz - 0.85, eaves]], -L / 2, L / 2));
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 8.2;
    kit.add(roof, prism([[6.6, eaves + 0.5], [5.4, eaves + 1.35], [0, ridge + 0.65], [-5.4, eaves + 1.35], [-6.6, eaves + 0.5]], x - 2.6, x + 2.6));
  }
  kit.add(M.dark, box(L - 1, 0.5, 2 * hz - 1.4, 0, 6.2, 0), tank(2, 5, 2.6, 1.3, 3.6, 6), rod(0.5, 13, 'z', 6.5, 3.4, 0, 10), ...[-3.6, 3.6].map((z) => box(0.7, 3, 0.4, 6.5, 4.6, z)));
  underneath(kit, L, 0, 5);
  return kit;
}
