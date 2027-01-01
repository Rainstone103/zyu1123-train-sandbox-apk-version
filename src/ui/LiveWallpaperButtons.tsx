import { useState } from 'react';
import { serializeSave } from '../core/save';
import { useStore } from '../app/store';
import { STORAGE_KEY, saveOf } from '../app/store/saved';
import {
  FPS_OPTIONS,
  QUALITY_OPTIONS,
  VIEW_OPTIONS,
  readWallpaperOptions,
  rememberWallpaperOptions,
  type WallpaperFps,
  type WallpaperOptions,
  type WallpaperQuality,
  type WallpaperView,
} from '../app/wallpaperOptions';

/** Choose the live wallpaper's view, rate and quality, then hand the setup to Android's installer. */
export function LiveWallpaperButtons({ configure = false }: { configure?: boolean }) {
  const [options, setOptions] = useState<WallpaperOptions>(readWallpaperOptions);
  const [status, setStatus] = useState('');

  const save = (next: WallpaperOptions): void => {
    setOptions(next);
    rememberWallpaperOptions(next);
    const bridge = (globalThis as {
      AndroidBridge?: { saveWallpaperOptions?(view: string, fps: string, quality: string): boolean | void };
    }).AndroidBridge;
    bridge?.saveWallpaperOptions?.(next.view, next.fps, next.quality);
  };

  const chooseView = (view: WallpaperView): void => save({ ...options, view });
  const chooseFps = (fps: WallpaperFps): void => save({ ...options, fps });
  const chooseQuality = (quality: WallpaperQuality): void => save({ ...options, quality });

  const create = (): void => {
    const bridge = (globalThis as {
      AndroidBridge?: { createLiveWallpaper?(view: string, fps: string, quality: string): boolean | void };
    }).AndroidBridge;
    if (!bridge?.createLiveWallpaper) {
      setStatus('只有 Android 版可以安装系统实时壁纸');
      return;
    }
    try {
      const state = useStore.getState();
      localStorage.setItem(STORAGE_KEY, serializeSave(saveOf(state)));
      localStorage.setItem(
        'train-sandbox:wallpaper-throttles',
        JSON.stringify(Object.fromEntries(state.trains.map((train) => [train.id, train.throttle]))),
      );
    } catch {
      // the cache cannot be written; the service will use what is already there
    }
    const accepted = bridge.createLiveWallpaper(options.view, options.fps, options.quality);
    setStatus(accepted === false ? '系统没有实时壁纸安装器' : '正在打开系统实时壁纸安装器……');
  };

  return (
    <>
      <p>运行时视角</p>
      <div className="segmented wide" role="group" aria-label="实时壁纸运行时视角">
        {VIEW_OPTIONS.map((view) => (
          <button key={view} aria-pressed={options.view === view} onClick={() => chooseView(view)}>
            {view === 'cab' ? '车头' : view === 'beside' ? '跟车' : '全景'}
          </button>
        ))}
      </div>
      {configure && (
        <>
          <p>帧率</p>
          <div className="segmented wide" role="group" aria-label="实时壁纸帧率">
            {FPS_OPTIONS.map((fps) => (
              <button key={fps} aria-pressed={options.fps === fps} onClick={() => chooseFps(fps)}>
                {fps === 'max' ? 'Max' : fps}
              </button>
            ))}
          </div>
          <p>画质</p>
          <div className="segmented wide" role="group" aria-label="实时壁纸画质">
            {QUALITY_OPTIONS.map((quality) => (
              <button key={quality} aria-pressed={options.quality === quality} onClick={() => chooseQuality(quality)}>
                {quality === 'rough' ? '粗糙' : '精细'}
              </button>
            ))}
          </div>
        </>
      )}
      <button className="btn" onClick={create}>
        创建并安装实时壁纸
      </button>
      <p>
        {status ||
          (configure
            ? 'Max 跟随系统刷新率；精细画质性能不足时优先降帧率。设置只在主菜单这里调整。'
            : '帧率和画质在标题页“创意工坊”的实时壁纸里调整。')}
      </p>
    </>
  );
}
