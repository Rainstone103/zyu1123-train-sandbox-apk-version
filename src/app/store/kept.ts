import { type LayoutFile, labelled, parseFile, serializeFile } from '../../core/save';

/**
 * The layouts that somebody has put away. Each of them has a place of its own
 * in what the page may keep, and what is there is just what a file of it says.
 */
export interface Kept extends LayoutFile {
  id: string;
}

const KEY = 'train-sandbox:layout:';

export const newId = (): string => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A page may keep five million characters. The last of them are for the table itself, which is written down all the time. */
const ROOM = 4_000_000;

/** So many tables are kept that nobody has put away. */
const SPARES = 3;

/** The latest first, and those that nobody has put away after all others. */
export const inOrder = (kept: readonly Kept[]): Kept[] => [...kept].sort((a, b) => Number(!!a.spare) - Number(!!b.spare) || b.time - a.time);

const keysOf = (store: Storage): string[] => Array.from({ length: store.length }, (_, i) => store.key(i) ?? '');

/** All of them, and how many there are besides that this version cannot read. */
export function readKept(): { kept: Kept[]; sealed: number } {
  try {
    const files = keysOf(localStorage)
      .filter((key) => key.startsWith(KEY))
      .map((key) => ({ id: key.slice(KEY.length), file: parseFile(localStorage.getItem(key) ?? '') }));
    const kept = files.flatMap(({ id, file }) => (typeof file === 'string' ? [] : [{ ...file, name: file.name || '布局', id }]));
    return { kept: inOrder(kept), sealed: files.length - kept.length };
  } catch {
    // there is nowhere to keep anything, as in the tests
    return { kept: [], sealed: 0 };
  }
}

/** Write one of them down, and throw away those that are to `go` for it. Returns whether there was room for it. If not, all of them are as they were. */
export function writeKept({ id, ...file }: Kept, go: readonly Kept[] = []): boolean {
  try {
    const text = serializeFile(file);
    const going = new Set([id, ...go.map((k) => k.id)].map((one) => KEY + one));
    const others = keysOf(localStorage).filter((key) => key.startsWith(KEY) && !going.has(key));
    if (others.reduce((sum, key) => sum + (localStorage.getItem(key) ?? '').length, text.length) > ROOM) return false;
    localStorage.setItem(KEY + id, text);
  } catch {
    return false;
  }
  for (const k of go) dropKept(k.id);
  return true;
}

/** Put something with the others that this version cannot read. A later one may be able to, and will find it there. */
export const seal = (text: string, name: string): void => localStorage.setItem(KEY + newId(), labelled(text, { name, time: Date.now() }));

export function dropKept(id: string): void {
  try {
    localStorage.removeItem(KEY + id);
  } catch {
    // then it is not there anyway
  }
}

/** Those that nobody has put away, and that are too many: the oldest of them, but never `opened`. */
export const surplus = (kept: readonly Kept[], opened?: string): Kept[] => inOrder(kept.filter((k) => k.spare && k.id !== opened)).slice(SPARES);

/** This name, or if it is taken the same with a number after it. */
export function freshName(name: string, kept: readonly Kept[]): string {
  const taken = new Set(kept.map((k) => k.name));
  if (!taken.has(name)) return name;
  const [, base, number] = name.match(/^(.*\S) (\d{1,3})$/) ?? [name, name, '1'];
  let next = Number(number) + 1;
  while (taken.has(`${base} ${next}`)) next++;
  return `${base} ${next}`;
}
