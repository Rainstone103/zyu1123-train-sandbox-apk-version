import type { SidePen } from '../../kit';

/** What is painted on the goods wagons of China. */

export const LETTERS = '#e6e2d4';

/** A class as it is painted on: a large letter, and its figures small. */
export function mark(pen: SidePen, letter: string, figures: string, u: number, y: number, size: number, color = LETTERS): void {
  const wide = letter.length * size * 0.72;
  const small = size * 0.62;
  pen.text(letter, u + wide / 2, y, size, color, undefined, 'hei');
  pen.text(figures, u + wide + figures.length * small * 0.3 + 0.1, y - size * 0.13, small, color, undefined, 'hei');
}

/** What it may carry and what it weighs, in small lines one below the other. */
export const notes = (pen: SidePen, lines: string[], u: number, y: number, size = 0.62, step = 0.8, color = LETTERS): void =>
  lines.forEach((line, i) => pen.text(line, u, y - i * step, size, color, undefined, 'hei'));
