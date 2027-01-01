/** The native-only switch for the web builds: disable mods for seven days, without writing any file. */
const UNTIL = 'train-sandbox:native-only-until';
const DAY = 24 * 60 * 60 * 1000;

/** How long the mods stay off once the switch is used. */
export const NATIVE_ONLY_DAYS = 7;

function storedUntil(): number {
  try {
    const value = Number(localStorage.getItem(UNTIL) ?? '0');
    return Number.isFinite(value) && value > Date.now() ? value : 0;
  } catch {
    return 0;
  }
}

const until = storedUntil();

/** `on` is fixed when the page loads; expiry is checked on the next load. */
export const nativeOnly = { on: until > 0, until };

/** Whole days still left, or 0 when the seven-day period is over. */
export function nativeDaysLeft(): number {
  const left = nativeOnly.until - Date.now();
  return left > 0 ? Math.ceil(left / DAY) : 0;
}

/** Start the seven days again. Nothing is written to a file; only this site's localStorage is used. */
export function enableNativeOnly(): boolean {
  try {
    const value = Date.now() + NATIVE_ONLY_DAYS * DAY;
    localStorage.setItem(UNTIL, String(value));
    nativeOnly.on = true;
    nativeOnly.until = value;
    return true;
  } catch {
    return false;
  }
}
