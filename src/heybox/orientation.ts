/**
 * The table is a wide thing. Ask the Heybox mini-program container for landscape and fullscreen
 * as soon as the page starts, and ask again when the page comes back to the front. The host
 * remembers the display target for the container, but returning from a game page restores
 * portrait, so the show event is important.
 */

import hbSDK from '@heybox/hb-sdk';

let started = false;
let forcing = false;
let queued = false;

async function askHost(): Promise<boolean> {
  try {
    const result = (await hbSDK.viewport.setDisplay({ orientation: 'landscape', fullscreen: true })) as
      | { supported?: boolean }
      | undefined;
    return result?.supported !== false;
  } catch {
    // Browser previews and older hosts do not support the display request.
    return false;
  }
}

async function forceLandscape(): Promise<void> {
  if (forcing) {
    queued = true;
    return;
  }
  forcing = true;
  await askHost();
  forcing = false;
  if (queued) {
    queued = false;
    void forceLandscape();
  }
}

/** Call once before rendering. */
export function startHeyboxOrientation(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  void forceLandscape();
  // The SDK channel can still be coming up on the first frame. Two bounded retries cover that.
  window.setTimeout(() => void forceLandscape(), 1300);
  window.setTimeout(() => void forceLandscape(), 2800);

  try {
    hbSDK.on('show', () => {
      void forceLandscape();
    });
  } catch {
    // The lifecycle event is optional in a plain browser.
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void forceLandscape();
  });
  window.addEventListener('orientationchange', () => {
    window.setTimeout(() => void forceLandscape(), 350);
  });
}

/** A fresh request from the settings button. */
export function turnLandscape(): void {
  void forceLandscape();
}
