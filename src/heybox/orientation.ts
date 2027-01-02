/**
 * The forced landscape is applied by CSS rotation in heybox/container.ts (the same approach as
 * the billiards mini-program). There is no host orientation request to wait for; these helpers
 * only re-run the stage fit after the page comes back to the front or from the settings button.
 */

import { refreshHeyboxStage } from './container';

let started = false;

/** Call once before rendering. */
export function startHeyboxOrientation(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.setTimeout(refreshHeyboxStage, 250);
  window.setTimeout(refreshHeyboxStage, 1200);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshHeyboxStage();
  });
  window.addEventListener('orientationchange', () => {
    window.setTimeout(refreshHeyboxStage, 250);
  });
}

/** Re-run the stage fit from the settings button. */
export function turnLandscape(): void {
  refreshHeyboxStage();
}
