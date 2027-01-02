import { create } from 'zustand';
import { jot, recall } from './memo';

/** How whoever plays likes to have things shown, which is kept for the next time. How finely they are drawn is in scene/drawing/pacing.ts. */

const POINTS = 'train-sandbox:points';
const AUTO_SNAP = 'train-sandbox:auto-snap';
const NO_COLLISION = 'train-sandbox:no-collision';
const AI_SANDBOX = 'train-sandbox:ai-sandbox';
const HEAD_TURN = 'train-sandbox:head-turn';
const VIEW_LIFT = 'train-sandbox:view-lift';
const RAIL_SOUND = 'train-sandbox:rail-sound';
const DOPPLER = 'train-sandbox:doppler';
const LIVING_CITY = 'train-sandbox:living-city';

interface Taste {
  /** The way that points are set is marked so boldly that it can be told from the other end of the table. */
  boldPoints: boolean;
  /** Near another piece that it belongs to, the one in hand goes to where it joins. */
  autoSnap: boolean;
  /** Components may be put down over one another. */
  noCollision: boolean;
  /** AI-designed layouts are shown in the layout drawer. */
  aiSandbox: boolean;
  /** The official 1.3 cab view may turn its head; off restores the fixed 1.2 forward view. */
  headTurn: boolean;
  /** The front camera is a quarter higher than 1.3's official height. */
  viewLift: boolean;
  /** The common joint knock is heard instead of the continuous rail roll. */
  railSound: boolean;
  /** The horn changes pitch with relative speed. */
  doppler: boolean;
  /** Cars, boats and people in the scenery come alive while running. */
  livingCity: boolean;
  setBoldPoints(on: boolean): void;
  setAutoSnap(on: boolean): void;
  setNoCollision(on: boolean): void;
  setAiSandbox(on: boolean): void;
  setHeadTurn(on: boolean): void;
  setViewLift(on: boolean): void;
  setRailSound(on: boolean): void;
  setDoppler(on: boolean): void;
  setLivingCity(on: boolean): void;
}

export const useTaste = create<Taste>()((set) => ({
  boldPoints: recall(POINTS) !== 'faint',
  autoSnap: recall(AUTO_SNAP) !== 'off',
  noCollision: recall(NO_COLLISION) === 'on',
  aiSandbox: recall(AI_SANDBOX) !== 'off',
  headTurn: recall(HEAD_TURN) !== 'off',
  viewLift: recall(VIEW_LIFT) !== 'off',
  railSound: recall(RAIL_SOUND) !== 'off',
  doppler: recall(DOPPLER) !== 'off',
  livingCity: recall(LIVING_CITY) !== 'off',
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
  setHeadTurn: (on) => {
    jot(HEAD_TURN, on ? 'on' : 'off');
    set({ headTurn: on });
  },
  setViewLift: (on) => {
    jot(VIEW_LIFT, on ? 'on' : 'off');
    set({ viewLift: on });
  },
  setRailSound: (on) => {
    jot(RAIL_SOUND, on ? 'on' : 'off');
    set({ railSound: on });
  },
  setDoppler: (on) => {
    jot(DOPPLER, on ? 'on' : 'off');
    set({ doppler: on });
  },
  setLivingCity: (on) => {
    jot(LIVING_CITY, on ? 'on' : 'off');
    set({ livingCity: on });
  },
}));
