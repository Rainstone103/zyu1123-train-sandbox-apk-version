import { create } from 'zustand';
import { LARGE_MAP, setLargeMap } from '../core/board';
import { jot, recall } from './memo';

/** How whoever plays likes to have things shown, which is kept for the next time. How finely they are drawn is in scene/drawing/pacing.ts. */

const POINTS = 'train-sandbox:points';
const AUTO_SNAP = 'train-sandbox:auto-snap';
const NO_COLLISION = 'train-sandbox:no-collision';
const CAB_ROTATE = 'train-sandbox:cab-rotate';

interface Taste {
  /** The way that points are set is marked so boldly that it can be told from the other end of the table. */
  boldPoints: boolean;
  /** Near another piece that it belongs to, the one in hand goes to where it joins. */
  autoSnap: boolean;
  /** Components may be put down over one another. */
  noCollision: boolean;
  /** The table may be made as large as 9600 mm each way instead of 4800. */
  largeMap: boolean;
  /** The driver's window has the left/straight/right 90° buttons. */
  cabRotate: boolean;
  setBoldPoints(on: boolean): void;
  setAutoSnap(on: boolean): void;
  setNoCollision(on: boolean): void;
  setLargeMap(on: boolean): void;
  setCabRotate(on: boolean): void;
}

export const useTaste = create<Taste>()((set) => ({
  boldPoints: recall(POINTS) !== 'faint',
  autoSnap: recall(AUTO_SNAP) !== 'off',
  noCollision: recall(NO_COLLISION) === 'on',
  largeMap: recall(LARGE_MAP) === 'on',
  cabRotate: recall(CAB_ROTATE) !== 'off',
  setBoldPoints: (on) => {
    jot(POINTS, on ? 'bold' : 'faint');
    set({ boldPoints: on });
  },
  setAutoSnap: (on) => {
    jot(AUTO_SNAP, on ? 'on' : 'off');
    set({ autoSnap: on });
  },
  setNoCollision: (on) => {
    jot(NO_COLLISION, on ? 'on' : 'off');
    set({ noCollision: on });
  },
  setLargeMap: (on) => {
    jot(LARGE_MAP, on ? 'on' : 'off');
    setLargeMap(on);
    set({ largeMap: on });
  },
  setCabRotate: (on) => {
    jot(CAB_ROTATE, on ? 'on' : 'off');
    set({ cabRotate: on });
  },
}));
