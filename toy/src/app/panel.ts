import { create } from 'zustand';

/** Whether the controller on the right is put away, to give the table more room. */
interface Panel {
  hidden: boolean;
  setHidden(hidden: boolean): void;
}

export const usePanel = create<Panel>((set) => ({
  hidden: false,
  setHidden: (hidden) => set({ hidden }),
}));
