/**
 * Heybox container fit.
 *
 * The mini-program page can be an iframe at the phone's real CSS width, so the 1040 px design
 * cannot rely on a viewport meta to be scaled down. `.app` is therefore a stage at least 1040
 * wide scaled by CSS to the width of the viewport. Every coordinate the app itself sees (Canvas
 * size, panels, pointer targets) is still in the original design pixels.
 *
 * The host tells us the real safe area in CSS pixels; those are divided by the stage scale and
 * written to `--toy-safe-*`, so the stage content moves in by the same physical distance.
 */

import hbSDK from '@heybox/hb-sdk';
import { withTimeout } from './sdk';

const DESIGN_WIDTH = 1040;

interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

let started = false;
let last = '';
let insetScale = 1;
let lastArea: SafeArea | undefined;

function writeSafeArea(area: SafeArea | undefined): void {
  if (!area) return;
  const px = (value: unknown): number => Math.ceil(Math.max(0, Number(value) || 0) * insetScale);
  const values = [px(area.top), px(area.right), px(area.bottom), px(area.left)];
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

export function applySafeArea(area: SafeArea | undefined): void {
  lastArea = area;
  writeSafeArea(area);
}

/** Make the design stage cover the real viewport without cropping or changing its internal layout. */
function syncStage(): void {
  const root = document.documentElement;
  const vw = Math.max(1, window.innerWidth || root.clientWidth || DESIGN_WIDTH);
  const vh = Math.max(1, window.innerHeight || root.clientHeight || 468);
  const width = Math.max(DESIGN_WIDTH, vw);
  const scale = vw / width;
  insetScale = 1 / scale;

  root.style.setProperty('--toy-stage-w', `${width}px`);
  root.style.setProperty('--toy-stage-h', `${vh * insetScale}px`);
  root.style.setProperty('--toy-stage-scale', `${scale}`);
  root.dataset.toyPage = '1';
  root.dataset.toyStage = scale < 0.9995 ? 'fit' : 'native';
  writeSafeArea(lastArea);
}

async function readWindowInfo(): Promise<void> {
  try {
    const info = await withTimeout(hbSDK.viewport.getWindowInfo(), 5000, 'getWindowInfo');
    const sa = info?.safeArea;
    if (!info || !sa) return;
    const width = Number(info.windowWidth) || window.innerWidth || 0;
    const height = Number(info.windowHeight) || window.innerHeight || 0;
    const area: SafeArea = {
      top: Math.max(Number(info.statusBarHeight) || 0, Number(sa.top) || 0),
      left: Math.max(0, Number(sa.left) || 0),
      right: Math.max(0, width - (Number(sa.right) || width)),
      bottom: Math.max(0, height - (Number(sa.bottom) || height)),
    };
    applySafeArea(area);
  } catch {
    // Browser preview and hosts without the measurement API keep the CSS defaults.
  }
}

/** Call once before rendering the app. */
export function startHeyboxContainer(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const root = document.documentElement;
  syncStage();

  void readWindowInfo();
  // Dark glyphs on the light paper background; ignored when the host has no such API.
  try {
    void hbSDK.viewport.setNavigationBarStyle({ foregroundStyle: 'dark' }).catch(() => {});
  } catch {
    // optional
  }

  let timer: number | undefined;
  const refit = (): void => {
    syncStage();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void readWindowInfo(), 250);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => {
    syncStage();
    window.setTimeout(() => void readWindowInfo(), 350);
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
      void readWindowInfo();
    }
  });
}
