/**
 * Toy container fit.
 *
 * The Toy page may be shown in an iframe whose width is the phone's real CSS width, so the
 * 1040 px design cannot rely on a viewport meta to be scaled down. `.app` is therefore a
 * 1040-wide stage scaled by CSS to the width of the viewport. Every coordinate the app itself
 * sees (Canvas size, panels, pointer targets) is still in the original design pixels.
 *
 * The new Toy detail page also draws its own header and side buttons over the work. The SDK
 * tells us how much room they take in real CSS pixels; those are divided by the stage scale
 * and written to `--toy-safe-*`, so the stage content moves in by the same physical distance.
 */

import { inToyPage, toySdk, withTimeout } from './sdk';
import type { TrainToyContainerState, TrainToySafeArea } from './env';

const DESIGN_WIDTH = 1040;
/** The host header is no longer reserved; only enough room to keep the bar off the very edge is. */
const COMPACT_TOP = 4;

let started = false;
let last = '';
let insetScale = 1;
let lastArea: TrainToySafeArea | undefined;

function writeSafeArea(area: TrainToySafeArea | undefined): void {
  if (!area) return;
  const px = (value: unknown): number => Math.ceil(Math.max(0, Number(value) || 0) * insetScale);
  // A full Toy header is taller than the bar needs. The capsule is avoided by the top bar's right
  // reserve instead, so only a few pixels of top inset remain.
  const top = Math.ceil(Math.min(Math.max(0, Number(area.top) || 0), COMPACT_TOP) * insetScale);
  const values = [top, px(area.right), px(area.bottom), px(area.left)];
  const key = values.join(',');
  if (key === last) return;
  last = key;
  const root = document.documentElement;
  root.style.setProperty('--toy-safe-top', `${values[0]}px`);
  root.style.setProperty('--toy-safe-right', `${values[1]}px`);
  root.style.setProperty('--toy-safe-bottom', `${values[2]}px`);
  root.style.setProperty('--toy-safe-left', `${values[3]}px`);
  if (values[0]! > 0) root.dataset.toyInsetTop = '1';
  else delete root.dataset.toyInsetTop;
  if (values[2]! > 0) root.dataset.toyInsetBottom = '1';
  else delete root.dataset.toyInsetBottom;
}

export function applySafeArea(area: TrainToySafeArea | undefined): void {
  lastArea = area;
  writeSafeArea(area);
}

/** Make the design stage cover the real viewport without cropping or changing its internal layout. */
function syncStage(): void {
  const root = document.documentElement;
  const vw = Math.max(1, window.innerWidth || root.clientWidth || DESIGN_WIDTH);
  const vh = Math.max(1, window.innerHeight || root.clientHeight || 468);
  const toy = inToyPage();
  const width = Math.max(DESIGN_WIDTH, vw);
  const scale = vw / width;
  insetScale = 1 / scale;

  root.style.setProperty('--toy-stage-w', `${width}px`);
  root.style.setProperty('--toy-stage-h', `${vh * insetScale}px`);
  root.style.setProperty('--toy-stage-scale', `${scale}`);
  if (toy) root.dataset.toyPage = '1';
  else delete root.dataset.toyPage;
  root.dataset.toyStage = scale < 0.9995 ? 'fit' : 'native';
  // The same safe-area numbers become larger inside the unscaled stage, so after the CSS
  // transform they cover the same physical strip of the phone.
  writeSafeArea(lastArea);
}

function applyState(state: TrainToyContainerState | null): void {
  const root = document.documentElement;
  if (!state) return;
  if (state.deviceType) root.dataset.toyDevice = state.deviceType;
  if (state.orientation) root.dataset.toyContainerOrientation = state.orientation;
  if (state.immersive) root.dataset.toyImmersive = '1';
  else delete root.dataset.toyImmersive;
  applySafeArea(state.safeArea);
}

async function readState(): Promise<TrainToyContainerState | null> {
  const sdk = toySdk();
  if (!sdk || typeof sdk.getContainerState !== 'function') return null;
  try {
    const state = await withTimeout(Promise.resolve(sdk.getContainerState()), 5000, 'getContainerState');
    applyState(state);
    return state;
  } catch {
    // The web preview and old Bilibili builds do not support it; the CSS defaults are still fine.
    return null;
  }
}

/** Call once before rendering the app. */
export function startToyContainer(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const root = document.documentElement;
  root.dataset.toyEnv = toySdk() ? 'present' : 'absent';
  syncStage();

  void readState();
  const sdk = toySdk();
  if (sdk && typeof sdk.onContainerChange === 'function') {
    try {
      sdk.onContainerChange((state) => {
        applyState(state);
        // The shell may report its new size a moment before the WebView finishes laying out.
        window.setTimeout(() => {
          syncStage();
          void readState();
          window.dispatchEvent(new Event('resize'));
        }, 120);
      });
    } catch {
      // Subscribing is optional.
    }
  }

  let timer: number | undefined;
  const refit = (): void => {
    syncStage();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void readState(), 250);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => {
    syncStage();
    window.setTimeout(() => void readState(), 350);
  });
  try {
    window.visualViewport?.addEventListener('resize', refit);
  } catch {
    // visualViewport is optional.
  }
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(refit);
    observer.observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      syncStage();
      void readState();
    }
  });
}
