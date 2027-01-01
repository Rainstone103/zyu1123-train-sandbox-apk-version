import { create } from 'zustand';

/** 0 is straight ahead, 1 is ninety degrees left, -1 is ninety degrees right. */
export type CabTurn = -1 | 0 | 1;

export const useCabTurn = create<{ turn: CabTurn; setTurn(turn: CabTurn): void }>((set) => ({
  turn: 0,
  setTurn: (turn) => set({ turn }),
}));
