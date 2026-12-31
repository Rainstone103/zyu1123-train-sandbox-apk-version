/**
 * The table is a wide thing. Ask the Toy container for landscape as soon as the page starts and
 * never draw a portrait page. This is the same order the billiards Toy uses: container mode first,
 * then (only after a real tap, and only if the container could not do it) the browser's fullscreen
 * plus orientation lock. The page itself always stays the one 1040 x 468 layout.
 */

import { isTouchDevice, toySdk } from './sdk';

const WAIT_MS = 1200;
const GESTURE_MS = 6000;

let started = false;
let forcing = false;
let queued = false;
let gestureAt = 0;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/** Whether the layout viewport is still taller than it is wide. */
function upright(): boolean {
  const w = window.innerWidth || document.documentElement.clientWidth || 0;
  const h = window.innerHeight || document.documentElement.clientHeight || 0;
  if (w > 0 && h > 0) return h > w * 1.05;
  try {
    return window.matchMedia('(orientation: portrait)').matches;
  } catch {
    return false;
  }
}

async function turned(ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (!upright()) return true;
    await wait(80);
  }
  return !upright();
}

/** The browser fallback from the billiards Toy. A phone browser only lets this run after a tap. */
async function browserLandscape(): Promise<boolean> {
  try {
    const element = document.documentElement;
    const request =
      element.requestFullscreen ??
      (element as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen;
    if (typeof request === 'function') await request.call(element);
  } catch {
    // Some WebViews have no fullscreen. The orientation lock below may still work.
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: string) => Promise<void> };
    if (typeof orientation?.lock === 'function') await orientation.lock('landscape');
  } catch {
    // Not available in a Web preview.
  }
  return turned(WAIT_MS);
}

async function forceLandscape(): Promise<void> {
  if (forcing) {
    queued = true;
    return;
  }
  forcing = true;
  let ok = false;

  const sdk = toySdk();
  if (sdk && typeof sdk.setContainerMode === 'function') {
    try {
      await Promise.resolve(sdk.setContainerMode({ orientation: 'landscape', immersive: isTouchDevice() }));
      ok = await turned(WAIT_MS);
    } catch {
      // Web previews and older B站 builds reject the request.
    }
  }

  const tappedRecently = Date.now() - gestureAt < GESTURE_MS;
  // Do not call requestFullscreen just because the page happened to load with an activation flag.
  // The browser fallback belongs to a real tap inside the work, exactly as in the billiards Toy.
  if (!ok && upright() && isTouchDevice() && tappedRecently) ok = await browserLandscape();

  forcing = false;
  if (queued) {
    queued = false;
    if (upright()) void forceLandscape();
  }
}

function tryAgain(): void {
  if (upright()) void forceLandscape();
}

/** Call once before rendering. Nothing is drawn when the host refuses to turn. */
export function startToyOrientation(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  void forceLandscape();
  // On the first load the SDK channel can still be coming up. Two bounded retries cover that.
  window.setTimeout(tryAgain, 1300);
  window.setTimeout(tryAgain, 2800);

  const tapped = (): void => {
    gestureAt = Date.now();
    tryAgain();
  };
  window.addEventListener('pointerdown', tapped, { capture: true, passive: true, once: true });
  window.addEventListener('keydown', tapped, { capture: true, once: true });
  window.addEventListener('orientationchange', () => {
    window.setTimeout(tryAgain, 350);
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tryAgain();
  });
}

/** A fresh user gesture from the settings button. */
export function turnLandscape(): void {
  gestureAt = Date.now();
  void forceLandscape();
}
