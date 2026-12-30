import { type Place, putInFolder, readFolder, takeFromFolder } from './folder';
import { type Kept, freshName, inOrder } from './kept';
import { putOnShelf, readShelf, takeOffShelf } from './shelf';

/**
 * All the layouts that are kept, wherever that is: one's own in the folder, and on the shelf of the page
 * what it has kept without being asked. Where there is no folder, everything is on the shelf.
 */

/** Write one of them down, and throw away those that are to `go` for it. Returns it as it is there, or null if there is no room for it. */
export function putAway(entry: Kept, go: readonly Kept[] = []): Kept | null {
  if (entry.spare || !globalThis.layoutFolder) return putOnShelf(entry, go) ? entry : null;
  const put = putInFolder(entry);
  // nobody had put it away until now
  if (put && !entry.file) takeOffShelf(entry.id);
  return put;
}

/** Returns whether it is gone. */
export function throwAway({ id, file }: Kept): boolean {
  if (file) return takeFromFolder(file);
  takeOffShelf(id);
  return true;
}

/**
 * Look into the folder, and say what there is altogether. One's own that are still on the shelf are taken
 * there: before there was a folder all of them were. If it is shut, that is all there is to say.
 */
export async function takeStock(): Promise<{ kept?: Kept[]; sealed?: number; place: Place } | null> {
  const found = await readFolder();
  if (!found) return null;
  const { path, shut, kept, sealed } = found;
  if (shut) return { place: { path, shut } };
  const shelf = readShelf();
  for (const one of shelf.kept) {
    if (one.spare) {
      kept.push(one);
      continue;
    }
    const there = kept.some(({ id }) => id === one.id);
    const put = there ? null : putInFolder({ ...one, name: freshName(one.name, kept) });
    if (there || put) takeOffShelf(one.id);
    if (!there) kept.push(put ?? one);
  }
  return { kept: inOrder(kept), sealed: sealed + shelf.sealed, place: { path, shut } };
}
