import type { SaveData } from '../core/save';
import { tableFrom } from './store/saved';
import { sim } from './fleet';

/** Builds a heavy AI layout away from the page; the finished table is cloned back to the main thread. */
self.onmessage = ({ data: message }: MessageEvent<{ id: string; data: SaveData }>): void => {
  const table = tableFrom(message.data, true);
  // The sim's trains are not part of the Table; they must come back as well.
  self.postMessage({ id: message.id, table, at: [...sim] });
};
