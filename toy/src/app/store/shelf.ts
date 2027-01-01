import { labelled, parseFile, serializeFile } from '../../core/save';
import { t } from '../../lang';
import { type Kept, inOrder, newId } from './kept';
import { inToyContainer } from '../../toy/sdk';

/**
 * What the page keeps by itself. Each layout has a place of its own there, and what is there is just
 * what a file of it says.
 */

export const SHELF_PREFIX = 'train-sandbox:layout:';
/** When the shelf last changed, for the Toy cloud copy. */
export const SHELF_AT_KEY = 'train-sandbox:layouts-at';

const KEY = SHELF_PREFIX;

function touched(): void {
  // The desktop keeps its shelf as a folder, where the shelf time has no part to play.
  if (globalThis.layoutFolder) return;
  try {
    localStorage.setItem(SHELF_AT_KEY, String(Date.now()));
  } catch {
    // A full cache still leaves the layout itself where it was.
  }
}

/** A page may keep five million characters. The last of them are for the table itself, which is written down all the time. */
const ROOM = 4_000_000;

const keysOf = (store: Storage): string[] => Array.from({ length: store.length }, (_, i) => store.key(i) ?? '');

/** All of them, and how many there are besides that this version cannot read. */
export function readShelf(): { kept: Kept[]; sealed: number } {
  try {
    const files = keysOf(localStorage)
      .filter((key) => key.startsWith(KEY))
      .map((key) => ({ id: key.slice(KEY.length), file: parseFile(localStorage.getItem(key) ?? '') }));
    const kept = files.flatMap(({ id, file }) => (typeof file === 'string' ? [] : [{ ...file, name: file.name || t('布局'), id }]));
    return { kept: inOrder(kept), sealed: files.length - kept.length };
  } catch {
    // there is nowhere to keep anything, as in the tests
    return { kept: [], sealed: 0 };
  }
}

/** Write one of them down, and throw away those that are to `go` for it. Returns whether there was room for it. If not, all of them are as they were. */
export function putOnShelf({ id, ...layout }: Kept, go: readonly Kept[] = []): boolean {
  let stored = false;
  let cloudOnly = false;
  try {
    const text = serializeFile(layout);
    const going = new Set([id, ...go.map((k) => k.id)].map((one) => KEY + one));
    const others = keysOf(localStorage).filter((key) => key.startsWith(KEY) && !going.has(key));
    if (others.reduce((sum, key) => sum + (localStorage.getItem(key) ?? '').length, text.length) <= ROOM) {
      localStorage.setItem(KEY + id, text);
      stored = true;
    }
  } catch {
    // The local cache is unavailable or full; below, Toy can still keep the layout in the cloud.
  }
  if (!stored) {
    let canUseCloud = false;
    try {
      canUseCloud = inToyContainer();
    } catch {
      // Outside a Toy container there is nowhere else to put it.
    }
    if (!canUseCloud) return false;
    cloudOnly = true;
  }
  for (const k of go) takeOffShelf(k.id);
  if (stored) touched();
  if (cloudOnly) {
    try {
      window.dispatchEvent(new Event('train:shelf-overflow'));
    } catch {
      // The store subscription still schedules the cloud copy.
    }
  }
  return true;
}

/** Put something with the others that this version cannot read. A later one may be able to, and will find it there. */
export const seal = (text: string, name: string): void => {
  localStorage.setItem(KEY + newId(), labelled(text, { name, time: Date.now() }));
  touched();
};

export function takeOffShelf(id: string): void {
  try {
    localStorage.removeItem(KEY + id);
    touched();
  } catch {
    // then it is not there anyway
  }
}
