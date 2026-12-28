import type { SidePen } from '../../kit';

/** What is painted on the goods wagons of Japan. */

export const WHITE = '#ece7d8';

/** What it may carry and what it weighs, in small lines one below the other. */
export const notes = (pen: SidePen, lines: string[], u: number, y: number, size = 0.8, step = 1.1, color = WHITE): void =>
  lines.forEach((line, i) => pen.text(line, u, y - i * step, size, color));
