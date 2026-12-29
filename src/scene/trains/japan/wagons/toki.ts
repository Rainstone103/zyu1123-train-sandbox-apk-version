import * as THREE from 'three';
import { bar, box, rod, shade } from '../../../drawing/build';
import { paint } from '../../../drawing/ink';
import { type Car, Half, M, loft, prism, underneath } from '../../kit';
import { WHITE, notes } from './lettering';

/** トキ25000, an open wagon whose sides are flaps that fall outwards, and whose ends are higher than they. */
const TOKI = { length: 89.3, half: 8.9, floor: 6.8, rim: 15.6, top: 19 };
const RED = '#97514a';
const PANELS = 6;

/** What lies in it: steel tubes, or ore under a sheet. */
export function toki(load: 'tubes' | 'sheet'): Car {
  const { length: L, half: hz, floor, rim, top } = TOKI;
  const steel = paint(RED);
  const half = new Half(L);
  const wide = (L - 1.2) / PANELS;
  for (let i = 0; i < PANELS; i++) {
    const [from, to] = [0.6 + i * wide, 0.6 + (i + 1) * wide];
    half.plate(steel, from + 0.1, to - 0.1, floor, rim, hz - 0.5, hz);
    half.wall(from + 0.1, to - 0.1, floor, rim, hz + 0.02, (pen) => {
      const w = pen.width;
      pen.fill(0, w, floor, rim, RED);
      pen.modelling(0.16);
      // each flap is pressed into two shallow trays
      for (const s of [0, 1]) {
        const [a, b] = [0.9 + s * (w / 2), w / 2 - 0.4 + s * (w / 2 - 0.5)];
        pen.round(a, b, floor + 1.1, rim - 1.1, 0.4, shade(RED, 0.84));
        pen.line([[a, floor + 1.4], [a, rim - 1.2], [b, rim - 1.2]], 0.3, shade(RED, 0.5));
        pen.line([[a + 0.3, floor + 1.15], [b, floor + 1.15], [b, rim - 1.4]], 0.18, shade(RED, 1.35));
      }
      if (i === 0) notes(pen, ['荷重 36t', '自重 17.0t'], 4.2, 11.7, 0.75, 1.3);
      if (i === 1) {
        pen.text('トキ', w * 0.74, 13, 0.9, WHITE);
        pen.text('29441', w * 0.74, 11.6, 1.5, WHITE);
        notes(pen, ['積 4.0', '空 1.6'], w * 0.74, 9.9, 0.6, 0.85);
      }
      if (i === 5) pen.text('形式トキ25000', w - 4.4, 13.9, 0.65, WHITE);
    });
    // hinges below, and the post that both neighbours are latched to
    for (const u of [from + 2.2, (from + to) / 2, to - 2.2]) half.plate(steel, u - 0.35, u + 0.35, 5.4, floor + 1.2, hz - 0.2, hz + 0.45);
    if (i) half.plate(steel, from - 0.35, from + 0.35, 5.2, rim - 0.6, hz - 0.3, hz + 0.6);
  }
  half.plate(steel, 0, L, 5.6, floor, hz - 0.8, hz + 0.1);
  half.plate(steel, 0.4, L - 0.4, rim - 0.35, rim + 0.05, hz - 0.45, hz + 0.3);
  half.plate(paint('#e7dfcb'), 58.6, 59.2, 1.6, 5.6, hz - 0.6, hz - 0.1);
  half.add(M.dark, bar([half.x(44), 3.4, hz - 1], [half.x(57), 4.2, hz - 1], 0.45), bar([half.x(44), 3.4, hz - 1], [half.x(44), 5.8, hz - 0.6], 0.45));

  const kit = half.whole();
  // the ends: boards with their upper corners cut off, stiffened by two posts and by ribs across
  const octagon: [number, number][] = [[hz + 0.2, 5.4], [hz + 0.2, rim + 0.2], [5.6, top], [-5.6, top], [-hz - 0.2, rim + 0.2], [-hz - 0.2, 5.4]];
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.35);
    kit.add(steel, prism(octagon, x - 0.35, x + 0.35));
    for (const z of [-3.2, 3.2]) kit.add(steel, box(0.8, top - 6, 0.7, x + s * 0.6, (top + 5.6) / 2, z));
    for (const y of [9.6, 13]) kit.add(steel, box(0.3, 0.3, 2 * hz, x + s * 0.4, y, 0));
    kit.add(M.steel, bar([x + s * 0.6, 8.4, s * 5.6], [x + s * 0.6, 8.4, s * 8.2], 0.24), rod(0.5, 1.4, 'y', x + s * 0.8, 6.2, s * 8, 8));
  }
  kit.add(paint('#8d8274', 'planks'), box(L - 1.2, 0.5, 2 * hz - 0.6, 0, floor + 0.1, 0));
  if (load === 'tubes') {
    const pipe = paint('#a8a297');
    for (const [row, count] of [[0, 5], [1, 4], [2, 3]]) {
      for (let i = 0; i < count; i++) {
        const [y, z] = [floor + 1.95 + row * 2.75, (i - (count - 1) / 2) * 3.2];
        kit.add(pipe, rod(1.55, 74, 'x', 0, y, z, 16));
        for (const s of [-1, 1]) kit.add(M.grille, rod(1.25, 0.1, 'x', s * 37.05, y, z, 16));
      }
    }
    for (const x of [-27, 0, 27]) for (const s of [-1, 1]) kit.add(M.steel, bar([x, floor + 0.6, s * 8], [x, floor + 9.3, s * 4.6], 0.24), bar([x, floor + 9.3, s * 4.6], [x, floor + 9.3, 0], 0.24));
  } else kit.add(paint('#6f8a6a'), sheeted(L / 2 - 1.6, hz + 0.25, rim, top + 0.6));
  underneath(kit, L, 5.4, 5.3);
  return kit;
}

/** A sheet over a load that is heaped: tight over the rim, hanging a little between the ropes that hold it. */
function sheeted(end: number, half: number, rim: number, top: number): THREE.BufferGeometry {
  const along = 40;
  const rows = Array.from({ length: along + 1 }, (_, i) => {
    const t = i / along;
    const x = end * (2 * t - 1);
    const rise = (top - rim) * Math.min(1, 6 * t, 6 * (1 - t)) * (0.88 + 0.12 * Math.cos(t * 5 * Math.PI) ** 2);
    const sag = 0.35 * Math.sin(t * 9 * Math.PI) ** 2;
    return Array.from({ length: 17 }, (__, j): [number, number, number] => {
      const v = 1 - j / 8; // from one side over to the other
      const over = Math.max(Math.abs(v) - 0.86, 0) / 0.14;
      return [x, over ? rim + 0.2 - over * (1.7 - sag) : rim + 0.2 + rise * (1 - (Math.abs(v) / 0.86) ** 2), Math.sign(v) * half * Math.min(Math.abs(v) / 0.86, 1)];
    });
  });
  return loft(rows, 0.5);
}
