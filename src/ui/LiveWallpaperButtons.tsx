import { useState } from 'react';
import { serializeSave } from '../core/save';
import { useStore } from '../app/store';
import { STORAGE_KEY, saveOf } from '../app/store/saved';

type Viewpoint = 'cab' | 'beside' | 'table';

const STORED = 'train-sandbox:wallpaper-view';

function remembered(): Viewpoint {
  try {
    const value = localStorage.getItem(STORED);
    if (value === 'cab' || value === 'beside' || value === 'table') return value;
  } catch {
    // a browser that does not keep storage still works with the default
  }
  return 'beside';
}

/** Choose the live wallpaper's running viewpoint, then hand the finished setup to Android's wallpaper installer. */
export function LiveWallpaperButtons() {
  const [view, setView] = useState<Viewpoint>(remembered);
  const [status, setStatus] = useState('');

  const choose = (next: Viewpoint): void => {
    setView(next);
    try {
      localStorage.setItem(STORED, next);
    } catch {
      // nothing to remember, only this viewing
    }
  };

  const create = (): void => {
    const bridge = (globalThis as {
      AndroidBridge?: { createLiveWallpaper?(view: string): boolean | void };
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
    const accepted = bridge.createLiveWallpaper(view);
    setStatus(accepted === false ? '系统没有实时壁纸安装器' : '正在打开系统实时壁纸安装器……');
  };

  return (
    <>
      <div className="segmented wide" role="group" aria-label="实时壁纸运行时视角">
        <button aria-pressed={view === 'cab'} onClick={() => choose('cab')}>
          车头
        </button>
        <button aria-pressed={view === 'beside'} onClick={() => choose('beside')}>
          跟车
        </button>
        <button aria-pressed={view === 'table'} onClick={() => choose('table')}>
          全景
        </button>
      </div>
      <button className="btn" onClick={create}>
        创建并安装实时壁纸
      </button>
      <p>{status || '先选运行时视角；点按钮后由系统壁纸安装器确认。'}</p>
    </>
  );
}
