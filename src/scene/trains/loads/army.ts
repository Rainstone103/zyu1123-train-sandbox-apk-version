import { type Assembly, type Model, bar, box, once } from '../../drawing/build';
import { type Paint, paint } from '../../drawing/ink';
import { Site } from '../../scenery/kit/site';
import { chassis, flanks, hull, lorryCab, wheels } from '../../scenery/kit/vehicles';
import { loft } from '../kit';
import { carrier63, carrier96, tank59, tank61 } from './armour';
import { aboard } from './cars';

/** What an army sends by rail. */

const DARK = paint('#46423c', 'bare');

/** The colours of a country's army: its vehicles, and the canvas over them. */
interface Coats {
  body: string;
  canvas: string;
}
export const JAPAN: Coats = { body: '#7a7c5c', canvas: '#8a8661' };
export const CHINA: Coats = { body: '#697a55', canvas: '#7b8560' };

/** A lorry on six wheels with a canvas over hoops on its tray: with its engine in front of the cab, or under it. */
function lorry(b: Site, { body, canvas }: Coats, bonnet: boolean): void {
  const [coat, cloth] = [paint(body), paint(canvas)];
  const half = 7.8;
  const nose = 23;
  const cab = bonnet ? 13.4 : nose;
  lorryCab(b, body, cab, half - 0.5, 8.6, 16.6, 5.4);
  if (bonnet) {
    // the bonnet, between guards that arch over the front wheels
    hull(b, coat, [[cab - 0.4, 5.4], [nose - 0.6, 5.4], [nose, 6.4], [nose - 0.4, 10.6], [cab - 0.4, 11.8]], 4.6);
    b.rect(DARK, -3.6, 3.6, 6.4, 10, nose + 0.1);
    for (let i = 0; i < 6; i++) b.rect(coat, -3.3 + i * 1.2, -2.8 + i * 1.2, 6.4, 10, nose + 0.16);
    for (const s of [-1, 1]) {
      b.at(s * 6.2, 0, 0, () => b.prism(coat, [[11.4, 6.6], [21.6, 6.6], [20.4, 8.1], [17.4, 8.9], [13.6, 8.6]], -1.6, 1.6), -Math.PI / 2);
      b.rod(paint('#e9e2cc', 'bare'), [s * 5.8, 9.2, 19.8], [s * 5.8, 9.2, 21], 0.95, { sides: 10 });
    }
  }
  b.block(coat, 0.8 - half, half - 0.8, 3.6, 5, nose, nose + 1);
  for (const s of [-1, 1]) b.block(coat, s * 4 - 0.6, s * 4 + 0.6, 4, 4.8, nose - 1.4, nose, false);
  chassis(b, -23, nose - 1, half, 5.6);
  const back = cab - 9.6;
  // the tray, and the canvas: straight at the sides and round on top, with a hoop showing through here and there
  hull(b, coat, [[-23.4, 5.6], [back, 5.6], [back, 9.4], [-23.4, 9.4]], half);
  const hoop = (y: number): [number, number][] => [[half - 0.1, 9.2], [half - 0.1, y - 2.6], [half - 1, y - 1], [half - 2.9, y - 0.2], [0, y], [2.9 - half, y - 0.2], [1 - half, y - 1], [0.1 - half, y - 2.6], [0.1 - half, 9.2]];
  b.prism(cloth, hoop(18), -23.2, back - 0.2);
  for (let i = 0; i <= 4; i++) {
    const w = -22.9 + (i * (back + 22.4)) / 4;
    b.prism(cloth, hoop(18.25).map(([u, v]): [number, number] => [u * 1.018, v]), w - 0.2, w + 0.2, false);
  }
  flanks(b, half, (side) => {
    for (let i = 0; i < 5; i++) side.rect(DARK, -23 + (i * (back + 23)) / 5, -22.7 + (i * (back + 23)) / 5, 5.8, 9.2, 0.12);
  });
  b.at(0, 0, 0, () => b.rect(DARK, -6, 6, 10, 16.4, 23.3), Math.PI);
  wheels(b, half, 3.4, [15.8, -8.4, -16.4], 2.2, coat);
}

/** A light vehicle with a canvas top. */
function jeep(b: Site, { body, canvas }: Coats): void {
  const coat = paint(body);
  const half = 5.4;
  hull(b, coat, [[-11.4, 3], [11, 3], [11.2, 7.4], [3.6, 7.9], [2.6, 7.4], [-11.4, 7.4]], half - 0.6);
  hull(b, paint(canvas), [[-11.2, 7.4], [1.6, 7.4], [0.8, 12], [0, 12.4], [-10.4, 12.2]], half - 0.7);
  b.facet(paint('#6d8288', 'bare'), [[-4, 8, 2.5], [4, 8, 2.5], [3.9, 11.6, 1.2], [-3.9, 11.6, 1.2]], false);
  flanks(b, half - 0.7, (side) => side.rect(DARK, -9.6, -5.6, 8.6, 11.2).rect(DARK, -4.4, 0.2, 8.6, 11.2));
  b.rect(DARK, -2.4, 2.4, 4.4, 7, 11.3);
  for (const s of [-1, 1]) b.block(coat, s * 4.7 - 0.9, s * 4.7 + 0.9, 6.2, 6.8, 4.4, 11, false).rod(paint('#e9e2cc', 'bare'), [s * 3.6, 6, 11.1], [s * 3.6, 6, 11.5], 0.8, { sides: 10 });
  b.at(0, 0, 0, () => b.rod(DARK, [0, 7.4, 11.3], [0, 7.4, 12.7], 2.5, { sides: 14 }), Math.PI);
  wheels(b, half, 2.5, [7.4, -7], 1.7, coat);
}

/** A field howitzer with its trails folded together, the way it is towed. */
function howitzer(b: Site, { body }: Coats): void {
  const coat = paint(body);
  wheels(b, 7, 3.3, [0], 2, coat);
  b.block(coat, -5.4, 5.4, 2.8, 4, -0.7, 0.7);
  // the shield, in two halves that lean back
  const leaf: [number, number][] = [[-2.7, 0], [2.7, 0], [2.7, 5.4], [1.6, 6.8], [-2.7, 6.8]];
  for (const s of [-1, 1]) b.at(s * 3.4, 3.8, 2, () => b.prism(coat, s > 0 ? leaf : leaf.map(([u, v]): [number, number] => [-u, v]).reverse(), -0.15, 0.15), 0, 0.22);
  b.rod(coat, [0, 7.2, -5], [0, 7.8, 17], 0.8, { to: 0.6, sides: 10, casts: true }).rod(coat, [0, 7.8, 15], [0, 7.85, 17.4], 0.95, { sides: 10 });
  b.rod(coat, [0, 6, -3], [0, 6.4, 8.6], 0.7, { sides: 8, casts: true }).rod(coat, [0, 8.9, -3], [0, 9.2, 7], 0.55, { sides: 8 });
  b.block(coat, -1.3, 1.3, 6, 8.6, -6.4, -3.4);
  for (const s of [-1, 1]) {
    b.rod(coat, [s * 2.6, 3.4, -0.4], [s * 1.1, 2.2, -19], 0.75, { sides: 6, casts: true });
    b.block(coat, s * 1.8 - 1, s * 1.8 + 1, 0.6, 3.4, -19.6, -19, false);
  }
}

/** Everything that they drive or tow, by its name and by whose it is. */
export const ARMY = {
  tank61: (b: Site) => tank61(b, JAPAN.body),
  carrier96: (b: Site) => carrier96(b, JAPAN.body),
  lorryJapan: (b: Site) => lorry(b, JAPAN, false),
  jeepJapan: (b: Site) => jeep(b, JAPAN),
  howitzerJapan: (b: Site) => howitzer(b, JAPAN),
  tank59: (b: Site) => tank59(b, CHINA.body),
  carrier63: (b: Site) => carrier63(b, CHINA.body),
  lorryChina: (b: Site) => lorry(b, CHINA, true),
  jeepChina: (b: Site) => jeep(b, CHINA),
  howitzerChina: (b: Site) => howitzer(b, CHINA),
};
export type Vehicle = keyof typeof ARMY;

const made = (kind: Vehicle): Model =>
  once(`load:army:${kind}`, () => {
    const b = new Site();
    ARMY[kind](b);
    return b.model();
  });

/** One of them on a deck, held by wooden wedges and by chains: how long and how wide it stands, in its own size. */
export function lashed(kit: Assembly, kind: Vehicle, x: number, deck: number, long: number, wide: number, scale = 1): void {
  kit.stand(made(kind), aboard(x, deck, 0, [scale, scale, scale]));
  const wood = paint('#b08f63');
  const chain = paint('#55504a', 'bare');
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      kit.add(wood, box(1.5, 1.1, 2.4, x + s * (long / 2 - 0.4), deck + 0.55, t * (wide / 2 - 2.2)));
      kit.add(chain, bar([x + s * (long / 2 - 3), deck + 5, t * (wide / 2 - 2.6)], [x + s * (long / 2 + 2), deck + 0.2, t * (wide / 2 - 0.6)], 0.2));
    }
  }
}

/** Crates under a sheet that is tied down over them: heights of what stands under it, one after the other. */
export function underCanvas(kit: Assembly, x0: number, x1: number, half: number, deck: number, heights: readonly number[], cloth: Paint): void {
  const along = 36;
  const rows = Array.from({ length: along + 1 }, (_, i) => {
    const t = i / along;
    const at = t * heights.length - 0.5;
    const [a, b] = [Math.max(Math.floor(at), 0), Math.min(Math.max(Math.ceil(at), 0), heights.length - 1)];
    const mix = Math.min(Math.max((at - a) * 3 - 1, 0), 1); // it runs steeply down from a high crate to a low one
    const end = Math.min(1, 14 * t, 14 * (1 - t));
    const high = (heights[a] + (heights[b] - heights[a]) * mix) * (0.12 + 0.88 * end);
    return Array.from({ length: 15 }, (__, j): [number, number, number] => {
      const v = 1 - j / 7;
      const edge = Math.max(Math.abs(v) - 0.72, 0) / 0.28;
      const fold = edge ? 0.35 * Math.sin(t * 40 + (v > 0 ? 0 : 2)) * edge : 0;
      return [x0 + (x1 - x0) * t, deck + 0.4 + high * (1 - edge) + (edge ? 0 : 0.25 * Math.cos(v * 4)), Math.sign(v) * (Math.min(Math.abs(v) / 0.72, 1) * (half - 0.7) + edge * 0.7 + fold)];
    });
  });
  kit.add(cloth, loft(rows, 0.5));
  const rope = paint('#55504a', 'bare');
  for (let i = 1; i < heights.length * 2; i++) {
    const t = i / (heights.length * 2);
    const x = x0 + (x1 - x0) * t;
    const high = heights[Math.min(Math.floor(t * heights.length), heights.length - 1)];
    if (i % 2) for (const s of [-1, 1]) kit.add(rope, bar([x, deck + high * 0.98, s * (half - 0.5)], [x, deck, s * (half + 0.2)], 0.2));
  }
}
