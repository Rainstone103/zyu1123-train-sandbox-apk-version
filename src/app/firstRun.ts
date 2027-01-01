/** Whether this installation has ever been in the sandbox, and the marker written after that first bit of play. */
const PLAYED = 'train-sandbox:played';

/** 0.0001 minutes: long enough to mean the table was really entered, short enough not to matter. */
export const PLAYED_AFTER = 1000 * 60 * 0.0001;

export function hasPlayed(): boolean {
  try {
    if (localStorage.getItem(PLAYED) === '1') return true;
    // A table saved by an earlier version also means this is not a fresh installation.
    return localStorage.getItem('train-sandbox') !== null;
  } catch {
    return true;
  }
}

export function notePlayed(): void {
  try {
    localStorage.setItem(PLAYED, '1');
  } catch {
    // storage is unavailable; this installation will keep behaving as a fresh one
  }
}
