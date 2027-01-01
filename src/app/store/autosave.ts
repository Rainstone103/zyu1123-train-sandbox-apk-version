import { serializeSave } from '../../core/save';
import { useStore } from './index';
import { MODE_KEY, ORIGIN_KEY, SAVED_AT_KEY, STORAGE_KEY, saveOf, writeOrigin } from './saved';

/** Keeps a copy of the table, for the next time. */

/** There was no room for the last copy. That is said once, and not again before there is. */
let full = false;
/** Set while the page is about to be replaced by a cloud copy, so the old table is not written over it. */
let held = false;
/** The title page is showing a sample of its own; the real table in the cache must not be written over. */
let paused = false;

export function holdAutosave(ms = 5000): void {
  held = true;
  window.setTimeout(() => {
    held = false;
  }, ms);
}

function save(): void {
  if (held || paused) return;
  const s = useStore.getState();
  try {
    localStorage.setItem(STORAGE_KEY, serializeSave(saveOf(s)));
    localStorage.setItem(ORIGIN_KEY, writeOrigin(s));
    localStorage.setItem(MODE_KEY, s.mode);
    localStorage.setItem(SAVED_AT_KEY, String(Date.now()));
    window.dispatchEvent(new Event('train:saved'));
    full = false;
  } catch {
    if (!full) s.notify('桌面没能自动存下来，存满了：先到“我的布局”里删掉几张，或者导出成文件以后再删');
    full = true;
  }
}

/** Stop saving while the title page shows its own table, and save what is on the table again once it is over. */
export function pauseAutosave(on: boolean): void {
  paused = on;
  if (!on) save();
}

/** Keep the copy up to date from now on. Call once at start-up. */
export function startAutosave(): void {
  let timer: number | undefined;
  useStore.subscribe((s, prev) => {
    const changed =
      s.layout !== prev.layout ||
      s.switches !== prev.switches ||
      s.held !== prev.held ||
      s.trains !== prev.trains ||
      s.chosen !== prev.chosen ||
      s.boxed !== prev.boxed ||
      s.origin !== prev.origin ||
      s.mode !== prev.mode;
    if (!changed || paused) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(save, 400);
  });
  // where the trains are only matters when the page is about to go away
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
}
