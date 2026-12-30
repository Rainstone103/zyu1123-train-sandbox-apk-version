import * as THREE from 'three';
import { rod } from '../../drawing/build';
import { type Car, FacePen, M } from '../kit';

/** The round boards of named trains, for the front of the engine and the rail of an observation car. Radius 1. */
type Board = (pen: FacePen) => void;
type Outline = [number, number][];

/** Hang a round board at x, with its middle at height y, facing forwards. */
export function hang(kit: Car, board: Board, x: number, y: number, r: number, thick = 0.4): void {
  const pen = new FacePen(1, -1, 1, 220);
  board(pen);
  kit.add(M.light, rod(r, thick, 'x', x + thick / 2, y, 0, 40));
  kit.paste(pen.canvas, new THREE.CircleGeometry(r, 40).rotateY(Math.PI / 2).translate(x + thick + 0.05, y, 0));
}

/** Letters along the lower edge, `half` degrees to either side of the lowest point. */
function along(pen: FacePen, text: string, r: number, half: number, size: number, color: string): void {
  [...text].forEach((letter, i) => {
    const a = ((i / (text.length - 1)) * 2 - 1) * half * (Math.PI / 180);
    pen.text(letter, r * Math.sin(a), -r * Math.cos(a), size, color);
  });
}

const UPPER_BIRD: Outline = [
  [-0.71, 0.24], [-0.6, 0.33], [-0.56, 0.46], [-0.41, 0.66], [-0.45, 0.5], [-0.44, 0.42], [-0.25, 0.56], [-0.36, 0.38], [-0.21, 0.35], [-0.37, 0.27], [-0.45, 0.18], [-0.6, 0.18],
];
const LOWER_BIRD: Outline = [
  [0.16, -0.14], [0.22, -0.05], [0.3, 0.02], [0.6, 0.08], [0.44, -0.05], [0.76, -0.08], [0.51, -0.14], [0.75, -0.22], [0.47, -0.21], [0.61, -0.37], [0.39, -0.3], [0.27, -0.21],
];

/** つばめ with two swallows, white on blue or gold on white. */
const swallows = (ground: string, ring: string, birds: string, kana: string, latin: string): Board => (pen) => {
  pen.fill(-1, 1, -1, 1, '#a9b2b8');
  pen.disc(0, 0, 0.92, ring);
  pen.disc(0, 0, 0.85, ground);
  pen.poly(UPPER_BIRD, birds);
  pen.poly(LOWER_BIRD, birds);
  pen.text('つ', 0.22, 0.56, 0.46, kana);
  pen.text('ば', 0.04, 0.13, 0.46, kana);
  pen.text('め', -0.2, -0.3, 0.46, kana);
  along(pen, 'TSUBAME', 0.68, 46, 0.19, latin);
};

/** The sign that the observation car carried, and the board of EF58 93. */
export const TSUBAME_TAIL = swallows('#28456f', '#dfe9ee', '#f4f5f0', '#c9503f', '#dfa03c');

/** As C62 17 carries it: one large swallow, climbing. */
export const TSUBAME_BLUE: Board = (pen) => {
  pen.fill(-1, 1, -1, 1, '#e9edf0');
  pen.disc(0, 0, 0.88, '#2d4f96');
  const bird: Outline = [
    [0.55, 0.66], [0.38, 0.74], [0.25, 0.6], [0.19, 0.49], [0.13, 0.58], [0.12, 0.76], [0, 0.82], [-0.17, 0.76], [-0.32, 0.61], [-0.62, 0.27], [-0.2, 0.55], [-0.12, 0.47], [-0.08, 0.3], [-0.2, 0.17],
    [-0.8, -0.3], [-0.27, 0.01], [-0.65, -0.53], [-0.08, -0.13], [-0.12, -0.56], [0.22, -0.06], [0.4, 0.11], [0.44, 0.3], [0.4, 0.47], [0.42, 0.58],
  ];
  pen.poly(bird, '#eef1f4');
  pen.text('つ', -0.56, 0.28, 0.46, '#cf9a63');
  pen.text('ば', -0.04, 0.02, 0.46, '#cf9a63');
  pen.text('め', 0.42, -0.24, 0.46, '#cf9a63');
  along(pen, 'TSUBAME', 0.72, 40, 0.2, '#eadfd6');
};

export const HOKUTOSEI: Board = (pen) => {
  pen.fill(-1, 1, -1, 1, '#c4cbd1');
  pen.disc(0, 0, 0.92, '#2c55b4');
  for (const [a, y] of [[-0.1, 0.79], [0.08, 0.72], [-0.29, 0.61], [0.07, 0.49], [0.26, 0.37], [0.46, 0.23], [0.76, 0.25]]) pen.disc(a, y, 0.05, '#f0cf5c');
  pen.text('北', -0.5, 0.15, 0.5, '#f7f7f4');
  pen.text('斗', 0.02, 0.05, 0.46, '#f7f7f4');
  pen.text('星', 0.52, -0.17, 0.56, '#f7f7f4');
  pen.line([[-0.62, -0.31], [0.1, -0.33]], 0.045, '#f0cf5c');
  pen.disc(-0.62, -0.31, 0.055, '#f0cf5c');
  along(pen, 'HOKUTOSEI', 0.79, 45, 0.2, '#eef0f2');
};

export const TWILIGHT: Board = (pen) => {
  pen.fill(-1, 1, -1, 1, '#f4ead6');
  pen.disc(0, 0, 0.94, '#d9498c');
  pen.poly([[-0.6, 0.25], [0.05, 0.38], [-0.18, 0.6], [0.4, 0.62], [0.68, 0.34], [0.27, 0.23]], '#ece7da');
  pen.text('Twilight', -0.07, 0.05, 0.28, '#2f2438');
  pen.text('Express', 0.11, -0.23, 0.28, '#2f2438');
  pen.line([[-0.73, -0.52], [-0.36, -0.45], [0, -0.52], [0.36, -0.45], [0.73, -0.52]], 0.055, '#f4ead6');
};
