import { useState } from 'react';

type WallpaperKind = 'home' | 'lock';

/** Two buttons that turn the current view into a static home or lock screen wallpaper. */
export function WallpaperButtons({ capture }: { capture?: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const apply = async (kind: WallpaperKind): Promise<void> => {
    if (busy) return;
    const bridge = (globalThis as { AndroidBridge?: { setWallpaper?(kind: string, image: string): boolean | void } }).AndroidBridge;
    if (!bridge?.setWallpaper) {
      setStatus('只有 Android 版可以设置系统壁纸');
      return;
    }
    if (!capture) {
      setStatus('壁纸场景还没准备好');
      return;
    }
    setBusy(true);
    setStatus('正在生成壁纸……');
    try {
      const picture = await capture();
      if (!picture) throw new Error('no picture');
      const accepted = bridge.setWallpaper(kind, picture);
      if (accepted === false) throw new Error('refused');
      setStatus(kind === 'lock' ? '锁屏壁纸已发给系统' : '桌面壁纸已发给系统');
    } catch {
      setStatus('壁纸生成失败，请再试一次');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="segmented wide" role="group" aria-label="系统壁纸">
        <button disabled={busy || !capture} onClick={() => void apply('home')}>
          桌面壁纸
        </button>
        <button disabled={busy || !capture} onClick={() => void apply('lock')}>
          锁屏壁纸
        </button>
      </div>
      <p>{busy ? '正在生成壁纸……' : status || (capture ? '把当前画面设为壁纸，不含操作界面；锁屏若被系统限制，会打开系统确认页。' : '当前场景准备好后才能设壁纸。')}</p>
    </>
  );
}
