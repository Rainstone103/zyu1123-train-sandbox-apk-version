import { create } from 'zustand';

/** Whether the cab head has turned away from straight ahead, and the one action that brings it back. */
interface CabLook {
  turned: boolean;
  recenter(): void;
}

export const useCabLook = create<CabLook>()(() => ({
  turned: false,
  recenter: () => {},
}));
