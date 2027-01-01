import type { Print } from '../drawing/print';
import type { Crate } from './crate';

/**
 * In the desktop app the largest vehicle bodies are made beside the page by workers.
 * The Heybox mini-program runs with worker-src 'none', so that road is closed and the
 * bodies are made on this thread, one at a time, for those who have something else to
 * do in between. This module keeps the same shape as the desktop one so the callers do
 * not need to know which platform they are on.
 */

export const orders = {
  /** Is there anybody to take them? */
  get areTaken(): boolean {
    return false;
  },
  /** Have a body made, if somebody still wants it when its turn comes. */
  body(_order: unknown, _isWanted: unknown): Promise<Crate | null> {
    return Promise.resolve(null);
  },
  /** Have the drawings on it made again. */
  drawings(_order: unknown): Promise<Print | null> {
    return Promise.resolve(null);
  },
};
