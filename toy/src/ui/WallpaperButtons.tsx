import { useState } from 'react';

type WallpaperKind = 'home' | 'lock';

/** Two buttons that turn the current view into a static home or lock screen wallpaper. The APK hands
 * the picture to Android's wallpaper manager; the browser downloads the picture instead. */
export function WallpaperButtons({ capture }: { capture?: () => Promise<string> }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const apply = async (kind: WallpaperKind): Promise<void> => {
    if (busy) return;
    if (!capture) {
      setStatus('壁纸场景还没准备好');
      return;
    }
    setBusy(true);
    setStatus('正在生成壁纸……');
    try {
      const picture = await capture();
      if (!picture) throw new Error('no picture');
      const bridge = (globalThis as { AndroidBridge?: { setWallpaper?(kind: string, image: string): boolean | void } }).AndroidBridge;
      if (bridge?.setWallpaper) {
        const accepted = bridge.setWallpaper(kind, picture);
        if (accepted === false) throw new Error('refused');
        setStatus(kind === 'lock' ? '锁屏壁纸已发给系统' : '桌面壁纸已发给系统');
      } else {
        // Btoy / CF are web pages without Android's wall-paper service: download the clean scene.
        const a = document.createElement('a');
        a.href = picture;
        a.download = `train-sandbox-${kind === 'lock' ? 'lock' : 'home'}-wallpaper.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setStatus(kind === 'lock' ? '锁屏壁纸图片已下载，可在相册中设为锁屏' : '桌面壁纸图片已下载，可在相册中设为桌面');
      }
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
      <p>
        {busy
          ? '正在生成壁纸……'
          : status ||
            (capture
              ? '把当前场景生成成图片；不包含操作界面。浏览器版会下载图片，APK 版会直接设置系统壁纸。'
              : '当前场景准备好后才能生成壁纸。')}
      </p>
    </>
  );
}
