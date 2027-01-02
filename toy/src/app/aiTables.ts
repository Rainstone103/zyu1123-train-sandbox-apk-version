import type { Table } from './store/table';
import type { Moving } from './fleet';
import { AI_LAYOUTS } from '../data/aiLayouts';
import { SIMPLE_BUILD } from './variant';

/** AI tables built in the background, so opening one of those big source files is not a long pause. */
type Prepared = { table: Table; at: [number, Moving][] };
const built = new Map<string, Prepared>();
let prepared = false;

/** The table of an AI layout if the background has finished it already; a fresh copy for this table. */
export function takeAiTable(id: string): Prepared | null {
  const prepared = built.get(id);
  if (!prepared) return null;
  try {
    const { table } = prepared;
    // The big arrays are shared and only rearranged on future steps; the boxes around them are new for this table.
    return {
      table: {
        ...table,
        layout: { ...table.layout, pieces: [...table.layout.pieces], scenery: [...table.layout.scenery] },
        switches: { ...table.switches },
        held: [...table.held],
        trains: table.trains.map((train) => ({ ...train })),
      },
      at: prepared.at.map(([id, at]) => [id, structuredClone(at)]),
    };
  } catch {
    return null;
  }
}

/** Start one worker after the page has settled; it builds each AI layout in turn. */
export function startAiTables(): void {
  if (prepared || SIMPLE_BUILD || typeof Worker === 'undefined') return;
  prepared = true;
  const worker = new Worker(new URL('./aiWorker.ts', import.meta.url), { type: 'module' });
  let next = 0;
  let timer = 0;
  const send = (): void => {
    const one = AI_LAYOUTS[next++];
    if (!one) {
      window.clearTimeout(timer);
      worker.terminate();
      return;
    }
    worker.postMessage({ id: one.id, data: one.data });
  };
  worker.onmessage = ({ data }: MessageEvent<{ id: string; table: Table; at: [number, Moving][] }>) => {
    built.set(data.id, { table: data.table, at: data.at });
    send();
  };
  worker.onerror = () => {
    worker.terminate();
  };
  // Let the first title picture settle before this takes a core.
  timer = window.setTimeout(send, 3000);
}
