import { open, rename, rm, writeFile } from 'node:fs/promises';
import { parse } from 'node:path';
import { setTimeout } from 'node:timers/promises';

/** How files are written that somebody cares about: none of them half, and none over another one by mistake. */

/** What the system calls the reason why something has gone wrong. */
export const codeOf = (error: unknown): string => (error instanceof Error && 'code' in error ? String(error.code) : '');

/** Write a file that is not there yet. If there is one, that fails with EEXIST. */
export async function create(path: string, what: string | Uint8Array): Promise<void> {
  const file = await open(path, 'wx');
  try {
    await file.writeFile(what);
    await file.sync();
  } catch (error) {
    await file.close();
    await rm(path, { force: true });
    throw error;
  }
  await file.close();
}

/** On Windows whatever looks for viruses, or takes copies to a cloud, may hold on to a file for a moment. */
async function patiently(act: () => Promise<void>): Promise<void> {
  for (let tries = 1; ; tries++) {
    try {
      return await act();
    } catch (error) {
      if (tries === 10 || !['EPERM', 'EACCES', 'EBUSY'].includes(codeOf(error))) throw error;
      await setTimeout(50);
    }
  }
}

/** Take a file away, if it is there. */
export const takeAway = (path: string): Promise<void> => patiently(() => rm(path, { force: true }));

/** Write a file in place of the one that is there. If that goes wrong, the one that was there is as it was. */
export async function replace(path: string, text: string): Promise<void> {
  const draft = `${path}.tmp`;
  try {
    await writeFile(draft, text, { flush: true });
    await patiently(() => rename(draft, path));
  } catch (error) {
    await rm(draft, { force: true });
    throw error;
  }
}

/** Have a file made under this name, or as long as `make` fails because there is one, with a number after it. Returns the name that it has got. */
export async function underFreeName(name: string, make: (name: string) => Promise<void>): Promise<string> {
  const { name: stem, ext } = parse(name);
  for (let number = 1; ; number++) {
    const free = number === 1 ? name : `${stem} ${number}${ext}`;
    try {
      await make(free);
      return free;
    } catch (error) {
      if (codeOf(error) !== 'EEXIST') throw error;
    }
  }
}
