import { create } from 'zustand';
import { nativeOnly } from './nativeMode';
import { jot, recall } from './memo';

/** How whoever plays likes to have things shown, which is kept for the next time. How finely they are drawn is in scene/drawing/pacing.ts. */

const POINTS = 'train-sandbox:points';
const AUTO_SNAP = 'train-sandbox:auto-snap';
const NO_COLLISION = 'train-sandbox:no-collision';
const AI_SANDBOX = 'train-sandbox:ai-sandbox';
const WALLPAPER = 'train-sandbox:wallpaper';
const HEAD_TURN = 'train-sandbox:head-turn';

interface Taste {
  /** The way that points are set is marked so boldly that it can be told from the other end of the table. */
  boldPoints: boolean;
  /** Near another piece that it belongs to, the one in hand goes to where it joins. */
  autoSnap: boolean;
  /** Components may be put down over one another. */
  noCollision: boolean;
  /** AI-designed layouts are shown in the layout drawer. */
  aiSandbox: boolean;
  /** The live wallpaper receives the current table. */
  wallpaper: boolean;
  /** The official 1.3 cab view may turn its head; off restores the fixed 1.2 forward view. */
  headTurn: boolean;
  setBoldPoints(on: boolean): void;
  setAutoSnap(on: boolean): void;
  setNoCollision(on: boolean): void;
  setAiSandbox(on: boolean): void;
  setWallpaper(on: boolean): void;
  setHeadTurn(on: boolean): void;
}

export const useTaste = create<Taste>()((set) => ({
  boldPoints: recall(POINTS) !== 'faint',
  autoSnap: !nativeOnly.on && recall(AUTO_SNAP) !== 'off',
  noCollision: !nativeOnly.on && recall(NO_COLLISION) === 'on',
  aiSandbox: !nativeOnly.on && recall(AI_SANDBOX) !== 'off',
  wallpaper: !nativeOnly.on && recall(WALLPAPER) !== 'off',
  headTurn: !nativeOnly.on && recall(HEAD_TURN) !== 'off',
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
  setAiSandbox: (on) => {
    jot(AI_SANDBOX, on ? 'on' : 'off');
    set({ aiSandbox: on });
  },
  setWallpaper: (on) => {
    jot(WALLPAPER, on ? 'on' : 'off');
    set({ wallpaper: on });
  },
  setHeadTurn: (on) => {
    jot(HEAD_TURN, on ? 'on' : 'off');
    set({ headTurn: on });
  },
}));
