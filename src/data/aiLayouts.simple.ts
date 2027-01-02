import type { SaveData } from '../core/save';

/** The simple release has no AI-designed layouts. */
export interface AiLayout {
  id: string;
  name: string;
  about: string;
  data: SaveData;
}

export const AI_LAYOUTS: readonly AiLayout[] = [];

export const aiLayoutById = (_id: string): AiLayout | undefined => undefined;
