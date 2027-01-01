import { usePace } from '../scene/drawing/pacing';

export const VIEW_OPTIONS = ['cab', 'beside', 'table'] as const;
export const WALLPAPER_VIEWS = VIEW_OPTIONS;
export const FPS_OPTIONS = ['5', '15', '20', '30', '60', 'max'] as const;
export const QUALITY_OPTIONS = ['rough', 'fine'] as const;
export type WallpaperView = (typeof WALLPAPER_VIEWS)[number];

export const WALLPAPER_FPS = FPS_OPTIONS;
export type WallpaperFps = (typeof WALLPAPER_FPS)[number];

export const WALLPAPER_QUALITY = QUALITY_OPTIONS;
export type WallpaperQuality = (typeof WALLPAPER_QUALITY)[number];

const VIEW = 'train-sandbox:wallpaper-view';
const FPS = 'train-sandbox:wallpaper-fps';
const QUALITY = 'train-sandbox:wallpaper-quality';

export interface WallpaperOptions {
  view: WallpaperView;
  fps: WallpaperFps;
  quality: WallpaperQuality;
}

export const DEFAULT_WALLPAPER: WallpaperOptions = { view: 'beside', fps: 'max', quality: 'fine' };

const oneOf = <T extends string>(value: string | null, options: readonly T[], fallback: T): T =>
  value && (options as readonly string[]).includes(value) ? (value as T) : fallback;

/** What the main-menu controls last chose. */
export function readWallpaperOptions(): WallpaperOptions {
  try {
    return {
      view: oneOf(localStorage.getItem(VIEW), WALLPAPER_VIEWS, DEFAULT_WALLPAPER.view),
      fps: oneOf(localStorage.getItem(FPS), WALLPAPER_FPS, DEFAULT_WALLPAPER.fps),
      quality: oneOf(localStorage.getItem(QUALITY), WALLPAPER_QUALITY, DEFAULT_WALLPAPER.quality),
    };
  } catch {
    return { ...DEFAULT_WALLPAPER };
  }
}

export function rememberWallpaperOptions(options: WallpaperOptions): void {
  try {
    localStorage.setItem(VIEW, options.view);
    localStorage.setItem(FPS, options.fps);
    localStorage.setItem(QUALITY, options.quality);
  } catch {
    // the next launch can use the defaults
  }
}

/** The live page asks for a quality but keeps the game's own saved quality setting untouched. */
export function setWallpaperQuality(quality: WallpaperQuality): void {
  usePace.getState().choose(quality === 'rough' ? 'rough' : 'fine', false);
}

/** Cap every animation frame of the page. `max` uses the highest refresh the display advertised. */
export function installFrameCap(fps: WallpaperFps, maxRefresh: number): void {
  const rate = fps === 'max' ? maxRefresh : Number(fps);
  if (!Number.isFinite(rate) || rate <= 0) return;
  const raf = window.requestAnimationFrame.bind(window);
  const every = 1000 / rate;
  let last = -Infinity;
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      if (time - last >= every - 0.5) {
        last = time;
        callback(time);
      } else {
        window.requestAnimationFrame(callback);
      }
    });
}
