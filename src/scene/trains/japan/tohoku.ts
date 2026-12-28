import type { Livery } from '../../../data/trains';
import { paint } from '../../drawing/ink';
import { GLASS, MIDDLE, PANE, SEAM, belly, curve, door, over, row, skirted, st, walled } from '../bullet';
import { type Car, type Hull, type SidePen, type Station, buildStreamliner, oval, twin } from '../kit';

/** Trains of the lines north of Tokyo, shaped after photographs taken from the side and from in front. */

// ---------------------------------------------------------------------------
// E5 series

const E5_FULL = st(94, 22.8, 4.7, 10.47, 9.5, 3.5, 0.8);
const E5_SHAPE: Station[] = [
  // a bill, narrower than the body, that widens to full width in two cheeks
  st(0, 8.1, 6.4, 1.4, 7.4, 2, 0.5),
  st(0.8, 9.5, 5, 4.2, 7.4, 2.1, 1.4),
  st(3, 10.7, 3.9, 6.6, 7.4, 2.2, 1.9),
  st(7, 11.6, 3, 7.9, 7.5, 2.2, 1.7),
  st(12, 12.1, 2.4, 8.6, 7.6, 2.1, 1.3),
  st(16.2, 12.4, 2.3, 9.5, 7.7, 1.8, 1),
  st(19, 12.6, 4.7, 10, 7.8, 1.65),
  st(26, 13.2, 4.7, 10.3, 8, 1.45),
  st(32, 14.1, 4.7, 10.4, 8.1, 1.35),
  st(38, 15.9, 4.7, 10.4, 8.3, 1.3),
  st(44, 17.9, 4.7, 10.4, 8.5, 1.35),
  st(51, 19.7, 4.7, 10.4, 8.8, 1.5),
  st(60, 21, 4.7, 10.45, 9.1, 1.9),
  st(74, 22.1, 4.7, 10.47, 9.4, 2.7),
  E5_FULL,
];
/** Covers all along the side, over the bogies as well: hardly more than the rim of a wheel shows. */
const E5_NOSE = skirted(E5_SHAPE, [
  [12, 2.4], [16.2, 1.9], [21, 1.9], [22.6, 2.5], [43, 2.5], [44.6, 1.9], [45.1, 1.9], [45.3, 4.7],
]);

function sideE5(pen: SidePen, livery: Livery, cab: boolean): void {
  const L = pen.width;
  const teal = livery.body;
  const hokkaido = livery.id === 'h5';
  const line = hokkaido ? '#8f63b5' : '#ea5c9f';
  const at = (d: number): number => L - d;
  const seam = '#0b504d';
  pen.fill(0, L, pen.low, pen.high, '#e8eaea');
  if (cab) {
    // green above, white below; the line between them sinks towards the nose
    const edge: [number, number][] = [[0, 7.9], [6, 8.2], [15, 8.4], [25, 8.6], [32, 9.2], [40, 10.2], [50, 11], [60, 11.4], [L, 11.4]];
    pen.poly([...edge.map(([d, y]): [number, number] => [at(d), y]), [at(L), pen.high + 1], [at(0), pen.high + 1]], teal);
    const band = edge.slice(3);
    pen.poly(
      [
        ...band.map(([d, y]): [number, number] => [at(d), y + (d < 28 ? 0 : 0.35)]),
        ...band.map(([d, y]): [number, number] => [at(d), y - (d < 28 ? 0.1 : 0.75)]).reverse(),
      ],
      line,
    );
    for (const [a, b] of [[91, 88], [99.5, 94.5], [161, 156]]) pen.seam(at(a), at(b), 7.6, 20.4, seam, 0.16);
    pen.pane(at(98.2), at(95.8), 14.6, 18.6, 0.7);
    pen.pane(at(159.7), at(157.3), 14.6, 18.6, 0.7);
    row(pen, at(112 + 6 * 6.5), 7, 6.5, 2.7, 13.4, 17.1);
    if (!hokkaido) {
      pen.poly([[at(103), 18.8], [at(106.4), 17.4], [at(104.2), 14]], '#dfe8e8'); // the falcon
      pen.poly([[at(103.4), 17.9], [at(105.4), 17], [at(104.1), 15]], teal);
    }
    pen.text(`${hokkaido ? 'H523' : 'E523'}-${livery.number}`, at(146), 8.6, 0.8, '#6a7074');
  } else {
    pen.fill(0, L, 11.4, pen.high, teal);
    pen.fill(0, L, 10.65, 11.75, line);
    for (const x of [1, L - 6]) {
      pen.seam(x, x + 5, 7.6, 20.4, seam, 0.16);
      pen.pane(x + 1.3, x + 3.7, 14.6, 18.6, 0.7);
    }
    row(pen, 13.6, 20, 6.5, 2.7, 13.4, 17.1);
    pen.fill(L - 11, L - 7.4, 17.8, 19.4, '#1c2226');
    pen.text(`${hokkaido ? 'H526' : 'E526'}-${livery.number}`, L - 14, 8.6, 0.8, '#6a7074');
  }
}

export function e5(kind: string, livery: Livery): Car {
  const cab = kind === 'cab';
  const L = cab ? 165.6 : MIDDLE;
  return buildStreamliner({
    length: L,
    stations: cab ? E5_NOSE : [{ ...E5_FULL, d: 0 }],
    side: (pen) => sideE5(pen, livery, cab),
    fit: (kit, hull) => {
      belly(kit, { colour: '#dfe3e3', length: L, half: 10.47, front: cab ? 32.8 : undefined, over: 2.5 });
      if (kind === 'motor') {
        walled(kit, livery.body, -36, 22.4, [[-20, 21.8], [-15, 25.1], [15, 25.1], [20, 21.8]], 7, 6.4);
      }
      if (!cab) return;
      bill(kit, hull, 7.7, 7.3, 4);
      kit.add(GLASS, hull.onTop(twin(curve([[36.2, 0], [36.6, 2.4], [38.4, 4.3], [42, 5.3], [46.5, 5.2], [51, 4.2], [54.6, 2.4], [56.4, 0]], 3))));
      kit.add(PANE, over(hull.onTop(twin([[37.8, 0], [38.2, 2.3], [39.8, 3.7], [42.6, 4.5], [46, 4.5], [46.6, 2.4], [46.9, 0]]))));
      // four lamps in a row behind the top edge of the windscreen
      const lamp = (a: number, wide: number) => over(hull.onTop([[48, a - wide], [48, a + wide], [50.6, a + wide * 0.9], [50.6, a - wide * 0.9]]));
      for (const a of [-2.25, -0.75, 0.75, 2.25]) kit.lens('head', lamp(a, 0.55));
      for (const a of [-3.5, 3.5]) kit.lens('tail', lamp(a, 0.4));
    },
  });
}


// ---------------------------------------------------------------------------
// E7 series. The nose is measured from a photograph of the side.

const E7_FULL = st(57, 22.8, 4.7, 10.56, 9.5, 3.5);
const E7_NOSE = skirted(
  [
    // a broad, flat bonnet with steep cheeks, both ending in the copper along its shoulders
    st(0, 7.2, 6, 1.3, 6.6, 2, 0.4),
    st(0.75, 8.1, 4.6, 3, 6.6, 2.3, 1),
    st(2.4, 9.5, 3.4, 4.9, 6.7, 2.7, 1.4),
    st(4.5, 10.6, 2.8, 6.4, 6.9, 3, 1.4),
    st(6.6, 11.6, 2.5, 7.5, 7.1, 3.1, 1.2),
    st(10.75, 13.3, 2.3, 8.9, 7.4, 3.2, 1),
    st(14.9, 14.9, 2.3, 9.7, 7.7, 3.2, 0.9),
    st(18.25, 15.9, 2.4, 10.1, 7.9, 3.1),
    st(21.2, 17.4, 4.3, 10.25, 8.1, 2.9),
    st(25.3, 18.9, 4.7, 10.4, 8.3, 2.9),
    st(29.1, 20.1, 4.7, 10.45, 8.5, 3),
    st(33.7, 21.1, 4.7, 10.5, 8.8, 3.1),
    st(38.25, 21.8, 4.7, 10.55, 9, 3.2),
    st(44.1, 22.4, 4.7, 10.56, 9.3, 3.3),
    st(50, 22.7, 4.7, 10.56, 9.4, 3.4),
    E7_FULL,
  ],
  [[10.75, 2.3], [17, 1.9], [19.2, 4.3], [40.2, 4.3], [42, 1.9], [42.8, 1.9], [43, 4.7]],
);

type Curve = [d: number, h: number][];
/** The copper bands of the cab, as lower and upper edges from the nose back. The blue is above the upper one. */
const E7_WAIST: { low: Curve; high: Curve } = {
  low: curve([[2.5, 6.6], [20, 6.7], [32, 7], [40, 7.6], [46, 8.4], [52, 9.4], [58, 10.4], [63, 10.9]]),
  high: curve([[2.5, 7.8], [20, 7.9], [32, 8.2], [40, 8.9], [46, 9.8], [52, 10.8], [58, 12], [63, 12.6]]),
};
const E7_BROW: { low: Curve; high: Curve } = {
  low: curve([[3.9, 7.9], [5.7, 9.4], [8, 10.7], [10.75, 11.8], [18.25, 14.1], [29, 17.2], [36, 18.4], [44, 19.3], [52, 19.8], [62, 20.1]]),
  high: curve([[2.5, 7.8], [3.9, 9.1], [6.2, 10.5], [10.75, 12.4], [18.25, 14.9], [29, 18.1], [36, 19.35], [44, 20.3], [52, 20.7], [62, 20.9]]),
};

function sideE7(pen: SidePen, livery: Livery, cab: boolean): void {
  const L = pen.width;
  const at = (d: number): number => L - d;
  const blue = livery.body;
  const [white, copper, roof] = ['#f1efe7', '#a87d56', '#5a79bd'];
  pen.fill(0, L, pen.low, pen.high, white);
  const between = (low: Curve, high: Curve, c: string): void =>
    pen.poly([...low.map(([d, y]) => [at(d), y] as const), ...[...high].reverse().map(([d, y]) => [at(d), y] as const)], c);
  const back = cab ? at(62) : L;
  pen.fill(0, back, 20.9, pen.high, roof);
  pen.fill(0, back, 20.1, 20.9, copper);
  pen.fill(0, back, 10.9, 12.6, copper);
  pen.fill(0, back, 10.1, 10.75, blue);
  if (cab) {
    const sky: Curve = [[62, pen.high + 1], [0, pen.high + 1], [0, 6.2], [2.5, 6.6]];
    pen.poly([...E7_BROW.high.map(([d, y]) => [at(d), y] as const), ...sky.map(([d, y]) => [at(d), y] as const)], blue);
    between(E7_BROW.low, E7_BROW.high, copper);
    between(E7_WAIST.low, E7_WAIST.high, copper);
    pen.poly([[at(50), 8.7], [at(56), 9.6], [at(62), 10.1], [at(62), 10.75], [at(57), 10.1]], blue);
    door(pen, at(48.8), at(44.6), 9.8, 18.9, [14.4, 17.8], SEAM, 1.7);
    door(pen, at(58.2), at(53.4), 7.6, 20, [14.6, 18.6]);
    row(pen, at(64.4 + 11 * 6.5 + 2.8), 12, 6.5, 2.8, 13.4, 17.1);
    door(pen, at(150), at(145.2), 7.6, 20, [14.6, 18.6]);
    pen.text(`E723-${livery.number}`, at(140), 8.4, 0.8, '#6a7074');
  } else {
    door(pen, 1.2, 6, 7.6, 20, [14.6, 18.6]);
    door(pen, L - 6, L - 1.2, 7.6, 20, [14.6, 18.6]);
    row(pen, 13.6, 20, 6.5, 2.8, 13.4, 17.1);
    pen.text(`E726-${livery.number}`, L - 14, 8.4, 0.8, '#6a7074');
  }
}

export function e7(kind: string, livery: Livery): Car {
  const cab = kind === 'cab';
  const L = cab ? 162.5 : MIDDLE;
  return buildStreamliner({
    length: L,
    stations: cab ? E7_NOSE : [{ ...E7_FULL, d: 0 }],
    side: (pen) => sideE7(pen, livery, cab),
    fit: (kit, hull) => {
      belly(kit, { colour: '#d9d8d0', length: L, half: 10.56, front: cab ? 29.7 : undefined });
      if (kind === 'motor') walled(kit, livery.body, -36, 22.4, [[-19, 21.8], [-15, 25.6], [15, 25.6], [19, 21.8]], 6.8, 6.4);
      if (!cab) return;
      // one dark oval from the foot of the windscreen to the crest, with the glass in three panes
      kit.add(GLASS, hull.onTop(twin([[18, 0], [18.4, 2.6], [20, 4.8], [23.4, 6.3], [28, 7], [33, 6.9], [38, 5.9], [42.5, 4], [45.5, 1.8], [46.2, 0]])));
      kit.add(PANE, over(hull.onTop(twin([[19.4, 0], [19.9, 2.4], [21.4, 4.2], [24.4, 5.5], [27.2, 5.9], [27, 3], [26.8, 0]]))));
      for (const s of [-1, 1]) {
        kit.add(PANE, over(hull.onTop([[28.6, 6], [33, 5.9], [35.6, 5.2], [34, 3.6], [30, 3.4], [28.4, 4.4]].map(([d, a]) => [d, a * s] as const))));
      }
      for (const side of [-1, 1] as const) {
        kit.add(GLASS, hull.onSide([[7.4, 9.7], [10.2, 11.3], [17.6, 12.4], [15.4, 11], [12.4, 10.2]], side));
        kit.lens('head', over(hull.onSide([[8.6, 10], [10.6, 10.95], [12.6, 11.3], [11.6, 10.3]], side), 0.06));
        kit.lens('head', over(hull.onSide([[12, 10.45], [13.1, 11.35], [15, 11.6], [14.2, 10.85]], side), 0.06));
        kit.lens('tail', over(hull.onSide([[14.8, 11.1], [15.5, 11.7], [16.9, 12], [15.6, 11.2]], side), 0.07), true);
      }
    },
  });
}

// ---------------------------------------------------------------------------
// E6 series, narrower than the others because its line was built for ordinary
// trains. The nose is measured from a photograph of the side.

const E6_HALF = 9.2;
const E6_FULL = st(76, 22.8, 4.7, E6_HALF, 9.5, 3.5);
const E6_NOSE = skirted(
  [
    st(0, 8.1, 6.2, 1.5, 7.4, 2, 0.4),
    st(0.6, 8.8, 5.6, 3.6, 7.4, 2.1, 1.2),
    st(2, 9.9, 5, 5.4, 7.4, 2.1, 1.7),
    st(3.8, 10.9, 4.6, 6.7, 7.4, 2.2, 1.9),
    st(6.5, 11.7, 4, 7.7, 7.4, 2.2, 1.7),
    st(9.3, 12.3, 2.9, 8.3, 7.5, 2.1, 1.3),
    st(12.9, 12.8, 2.5, 8.8, 7.6, 1.95, 1),
    st(16.6, 13.3, 2.2, 9, 7.7, 1.8),
    st(20.2, 13.7, 3.2, 9.1, 7.8, 1.65),
    st(23, 14.1, 4.7, 9.15, 7.9, 1.5),
    st(28.4, 16.6, 4.7, E6_HALF, 8.1, 1.38),
    st(33.9, 18.9, 4.7, E6_HALF, 8.3, 1.36),
    st(39.4, 19.8, 4.7, E6_HALF, 8.5, 1.45),
    st(48.5, 20, 4.7, E6_HALF, 8.8, 1.8),
    st(57.7, 21.2, 4.7, E6_HALF, 9.1, 2.3),
    st(69, 22.6, 4.7, E6_HALF, 9.4, 3.2),
    E6_FULL,
  ],
  [[12.9, 2.5], [14.7, 2.2], [22, 1.9], [24.2, 1.9], [26, 2.5], [45.6, 2.5], [47.4, 1.9], [47.9, 1.9], [48.1, 4.7]],
);
/** Where the red of the bill meets the white below it, back to the point of the wedge that it ends in. */
const E6_LINE: Curve = curve([[0, 7.8], [7, 7.6], [12, 7.5], [16.6, 7.65], [25.7, 8.4], [34.8, 9.3], [44, 10.4], [53, 11.6], [59.5, 12.1]]);
/** From that point forward over the wedge to the tip of the white cheek, and back along the top of the cheek. */
const E6_CHEEK: Curve = [
  [53, 11.75], [44, 11], [34.8, 10.3], [25.7, 9.85], [21.6, 9.8],
  ...curve([[24.8, 11.9], [27, 13.7], [34.8, 15.3], [39.4, 16.4], [44, 17.4], [48.5, 18], [57.7, 18.8], [66.8, 19.6], [76, 20.2]]),
];

function sideE6(pen: SidePen, livery: Livery, cab: boolean): void {
  const L = pen.width;
  const at = (d: number): number => L - d;
  const red = livery.body;
  pen.fill(0, L, pen.low, pen.high, '#eeeeec');
  pen.fill(0, cab ? at(76) : L, 20.2, pen.high, red);
  pen.fill(0, cab ? at(75) : L, 11.5, 12.4, '#a7abb0');
  if (cab) {
    pen.poly([...[...E6_LINE, ...E6_CHEEK].map(([d, y]) => [at(d), y] as const), [at(76), pen.high + 1], [at(0), pen.high + 1]], red);
    pen.poly([[at(75.1), 12.4], [at(72.6), 11.9], [at(75.1), 11.5]], '#a7abb0');
    door(pen, at(72), at(67.2), 7.6, 19, [14.2, 17.8]);
    row(pen, at(77 + 7 * 6.1 + 2.7), 8, 6.1, 2.7, 13, 16);
    door(pen, at(136.4), at(131.6), 7.6, 19.6, [14.2, 17.8]);
    pen.text(`E611-${livery.number}`, at(127), 8.2, 0.75, '#6a7074');
  } else {
    door(pen, 1.2, 6, 7.6, 19.6, [14.2, 17.8]);
    row(pen, 12.4, 17, 6.1, 2.7, 13, 16);
    pen.text(`E625-${livery.number}`, L - 13, 8.2, 0.75, '#6a7074');
  }
  pen.line([[0, 6], [cab ? at(50) : L, 6]], 0.12, '#c9cac6');
}

export function e6(kind: string, livery: Livery): Car {
  const cab = kind === 'cab';
  const L = cab ? 144.2 : 128.1;
  return buildStreamliner({
    length: L,
    stations: cab ? E6_NOSE : [{ ...E6_FULL, d: 0 }],
    side: (pen) => sideE6(pen, livery, cab),
    fit: (kit, hull) => {
      belly(kit, { colour: '#dededa', length: L, half: E6_HALF, front: cab ? 35.9 : undefined, rear: 19.8, over: 2.5 });
      if (kind === 'motor') walled(kit, '#e4e4e0', -28, 22.4, [[-17, 21.8], [-13, 27.2], [9, 27.2], [17, 21.8]], 6.4, 6.4);
      if (!cab) return;
      bill(kit, hull, 7.6, 6.6, 3.7);
      kit.add(paint('#3a2a2e', 'bare'), hull.seam(Array.from({ length: 24 }, (_, i) => [0.001, 4 + i * 0.31] as const)));
      kit.add(GLASS, hull.onTop(twin([[22.8, 0], [23.4, 3], [24.8, 4.6], [28, 5.3], [33, 5.3], [38, 4.8], [42, 3.6], [44.4, 1.8], [45, 0]])));
      kit.add(PANE, over(hull.onTop(twin([[24.4, 0], [24.9, 2.8], [26.2, 4], [29, 4.5], [33, 4.5], [36.4, 4], [37, 2], [37.2, 0]]))));
      for (const side of [-1, 1] as const) {
        kit.add(GLASS, hull.onSide([[24.4, 10.5], [28.2, 10.7], [33.3, 12.1], [36.2, 13.9], [31.8, 14]], side));
        kit.lens('head', over(hull.onSide([[26, 10.9], [28.2, 11.1], [30.4, 12.3], [28.8, 12.4]], side), 0.06));
        kit.lens('head', over(hull.onSide([[29.4, 11.7], [31.2, 12], [33.4, 13.4], [31.8, 13.4]], side), 0.06));
        kit.lens('tail', over(hull.onSide([[33, 12.6], [34, 12.9], [35, 13.6], [34, 13.6]], side), 0.07), true);
      }
    },
  });
}

/** The seam round the big cover that hides the coupler in the nose. */
function bill(kit: Car, hull: Hull, y: number, wide: number, high: number): void {
  const ring = oval(0, y, wide, high, 80);
  kit.add(paint('#3a3a3e', 'bare'), hull.seam([...ring, ring[0]]));
}
