import { create } from 'zustand';

/** Whether the living city layer is actually handling the movable scenery right now. */
export const useLivingState = create<{ active: boolean }>(() => ({ active: false }));

export const useLivingActive = (): boolean => useLivingState((s) => s.active);
