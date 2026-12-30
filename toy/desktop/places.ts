import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { replace } from './files.ts';

/** The folders that somebody has chosen, which are to be the same the next time. */
interface Places {
  /** For the layouts that are put away. */
  layouts?: string;
  /** For the files that are sent out. */
  files?: string;
}

const NOTE = 'places.json';
const noteOf = (): string => join(app.getPath('userData'), NOTE);

function read(): Places {
  let noted: unknown;
  try {
    noted = JSON.parse(readFileSync(noteOf(), 'utf8'));
  } catch {
    // nobody has chosen any yet
  }
  const { layouts, files } = (noted ?? {}) as Record<keyof Places, unknown>;
  return { ...(typeof layouts === 'string' && { layouts }), ...(typeof files === 'string' && { files }) };
}

let places: Places | undefined;

export const placeFor = (what: keyof Places): string | undefined => (places ??= read())[what];

export async function choosePlace(what: keyof Places, folder: string): Promise<void> {
  const chosen = { ...(places ??= read()), [what]: folder };
  await replace(noteOf(), JSON.stringify(chosen));
  places = chosen;
}
