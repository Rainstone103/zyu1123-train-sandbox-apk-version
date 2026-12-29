import type { LayoutFile } from '../../core/save';

/** A layout that somebody has put away, or that was about to be lost. */
export interface Kept extends LayoutFile {
  id: string;
  /** What its file is called, if it lies in the folder for the layouts and not on the shelf of the page. */
  file?: string;
}

export const newId = (): string => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** So many tables are kept that nobody has put away. */
const SPARES = 3;

/** The latest first, and those that nobody has put away after all others. */
export const inOrder = (kept: readonly Kept[]): Kept[] => [...kept].sort((a, b) => Number(!!a.spare) - Number(!!b.spare) || b.time - a.time);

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
