import type { FacePen, SidePen } from '../kit';

/** What the locomotives called 和谐 have written on them. Places along a side are told as its reader sees it, from left to right. */

type Board = SidePen | FacePen;

const along = (pen: Board) => ('far' in pen && pen.far ? (x: number): number => pen.width - x : (x: number): number => x);

/**
 * 和谐, traced from the side of HXD3D 0250: no typeface has these forms.
 * Outlines in 1/125 mm of that side, y downwards. Where one encloses a counter, it runs round it as well.
 */
const HE = [
  // 禾
  '555,62 585,72 603,110 595,138 560,158 515,170 518,205 526,240 580,240 615,255 625,285 605,308 565,315 530,320 555,350 590,385 625,420 632,440 625,462 605,466 575,457 540,437 520,432 514,470 518,560 524,640 518,675 495,698 460,707 430,697 418,680 418,640 424,560 428,440 410,445 380,480 330,535 280,575 240,595 205,592 165,570 140,545 130,525 150,510 210,485 290,440 350,390 390,345 410,310 360,312 290,328 255,335 225,325 212,305 218,280 240,250 270,232 295,228 340,235 400,235 420,222 426,205 418,185 400,178 340,180 290,175 260,160 248,140 252,125 270,118 340,118 420,108 480,90 530,68',
  // 口
  '640,215 655,192 690,183 720,185 750,197 830,200 920,198 950,188 975,185 1005,200 1025,235 1022,300 1010,380 1005,450 1000,520 985,540 960,542 925,528 895,508 850,500 790,503 765,515 740,532 715,535 690,525 675,505 660,430 645,340 640,280 735,290 735,310 738,370 745,415 770,430 860,432 905,425 918,400 918,310 915,285 890,273 780,273 745,275 735,290 640,280',
];
const XIE = [
  // 讠
  '1375,130 1390,108 1420,103 1455,112 1485,140 1530,175 1557,198 1560,215 1545,228 1500,228 1440,215 1395,198 1370,175 1366,150',
  '1240,350 1260,320 1295,285 1325,268 1350,275 1370,287 1405,287 1445,268 1475,265 1505,275 1522,295 1526,320 1515,400 1505,480 1505,540 1520,555 1545,545 1575,515 1600,505 1620,510 1625,530 1605,570 1565,630 1520,680 1475,705 1435,710 1400,698 1380,672 1380,650 1400,610 1415,540 1425,460 1428,390 1415,370 1380,365 1310,375 1270,380 1245,370',
  // 比
  '1625,105 1640,88 1665,87 1690,100 1702,125 1700,145 1740,148 1790,150 1813,160 1813,185 1795,195 1750,197 1705,202 1703,270 1740,272 1785,268 1808,280 1805,300 1770,325 1710,355 1660,378 1630,382 1600,372 1580,350 1582,325 1605,295 1620,280 1620,200 1622,130',
  '1835,95 1850,73 1875,67 1900,77 1917,100 1912,135 1905,172 1950,165 1975,140 1995,115 2020,108 2045,115 2060,135 2055,165 2030,185 1980,210 1930,218 1902,222 1905,250 1925,280 1960,286 2050,285 2110,278 2150,266 2175,270 2180,290 2165,330 2140,370 2110,395 2075,402 2030,395 1960,380 1900,360 1855,330 1828,300 1825,270 1830,180',
  // 白
  '1765,345 1785,330 1815,325 1840,335 1845,360 1830,405 1900,405 1960,403 2000,403 2035,412 2052,435 2052,470 2040,550 2045,640 2042,680 2025,708 1985,717 1945,712 1900,700 1830,697 1770,705 1725,717 1690,718 1660,705 1648,680 1650,605 1735,600 1742,620 1765,630 1925,630 1945,625 1953,605 1950,588 1935,577 1765,578 1745,585 1735,600 1650,605 1648,495 1735,490 1745,512 1765,520 1925,520 1945,515 1952,495 1950,475 1935,465 1760,465 1745,470 1735,490 1648,495 1642,450 1650,420 1675,403 1705,408 1730,415 1745,405 1755,370',
];

interface Glyph {
  strokes: [number, number][][];
  /** The box that it fills, from its left edge and from the top. */
  box: readonly [x: number, y: number, wide: number, tall: number];
}

const traced = (strokes: string[], box: Glyph['box']): Glyph => ({
  strokes: strokes.map((outline) => outline.split(' ').map((point) => point.split(',').map(Number) as [number, number])),
  box,
});

const GLYPHS = { 和: traced(HE, [130, 62, 895, 645]), 谐: traced(XIE, [1240, 67, 940, 650]) };

/** Paint one of the two characters into a box: from x0 to x1, and from y0 up to y1. */
export function hexie(pen: Board, glyph: keyof typeof GLYPHS, x0: number, x1: number, y0: number, y1: number, color: string): void {
  const { strokes, box: [left, top, wide, tall] } = GLYPHS[glyph];
  const to = along(pen);
  for (const outline of strokes) {
    pen.poly(outline.map(([x, y]) => [to(x0 + ((x - left) / wide) * (x1 - x0)), y1 - ((y - top) / tall) * (y1 - y0)]), color);
  }
}

/** An engine's class and number, with a small D after the first two letters: where each of the three parts begins and ends, how tall they are. */
export interface Plate {
  digits: string;
  letters: readonly [x0: number, x1: number, tall: number];
  d: readonly [x0: number, x1: number, tall: number];
  number: readonly [x0: number, x1: number, tall: number];
}

/** Write it on a line at the height y, the digits narrow and one by one. */
export function numbered(pen: Board, { digits, letters, d, number }: Plate, y: number, color: string): void {
  const to = along(pen);
  const put = (text: string, x0: number, x1: number, tall: number, wide = x1 - x0): void =>
    pen.text(text, to((x0 + x1) / 2), y + tall * 0.5, tall / 0.65, color, wide, 'song');
  const [left, right, high] = letters;
  const wide = (right - left) * 0.45;
  put('H', left, left + wide, high);
  put('X', right - wide, right, high);
  put('D', ...d);
  const [x0, x1, tall] = number;
  const step = (x1 - x0) / digits.length;
  [...digits].forEach((digit, i) => put(digit, x0 + i * step, x0 + (i + 1) * step, tall, step * (digit === 'D' ? 1.1 : 0.78)));
}

/** The railways' badge: the section of a rail inside a ring that stands for the character 人. The ring reaches `size` out from its middle at the height y. */
export function emblem(pen: FacePen, y: number, size: number, color: string): void {
  const at = (points: [number, number][]): [number, number][] => points.map(([px, py]) => [px * size, y + py * size]);
  const ring = Array.from({ length: 25 }, (_, i): [number, number] => {
    const a = ((-60 + i * 12.5) * Math.PI) / 180;
    return [0.88 * Math.cos(a), 0.88 * Math.sin(a)];
  });
  pen.line(at(ring), 0.24 * size, color);
  pen.poly(at([[-0.2, 0.9], [0.2, 0.9], [0.2, 1.11], [-0.2, 1.11]]), color);
  pen.poly(at([[-0.37, 0.13], [-0.29, 0.21], [0.29, 0.21], [0.37, 0.13], [0.37, -0.08], [0.1, -0.2], [0.1, -0.92], [0.64, -1.04], [0.64, -1.17], [-0.64, -1.17], [-0.64, -1.04], [-0.1, -0.92], [-0.1, -0.2], [-0.37, -0.08]]), color);
  pen.quiet(-1.05 * size, 1.05 * size, y - 1.22 * size, y + 1.16 * size);
}
