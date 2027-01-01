import iteration from '../../android/iteration.txt?raw';
import { version } from '../../package.json';
import { useEffect, useRef, useState } from 'react';
import { continueSandbox, newSandbox } from '../app/title';
import { useTaste } from '../app/taste';
import { SAMPLES } from '../core/samples';
import type { Seat } from '../app/store/state';
import { Logo } from './TopBar';
import { LiveWallpaperButtons } from './LiveWallpaperButtons';
import { WallpaperButtons } from './WallpaperButtons';

/** The four ways off the title page: a new empty table, the table in the cache, the few settings that belong to the table, and out. */
function Choice({ name, about, primary, quit, onClick }: { name: string; about: string; primary?: boolean; quit?: boolean; onClick(): void }) {
  return (
    <button className="title-choice" data-primary={primary || undefined} data-quit={quit || undefined} onClick={onClick}>
      <strong>{name}</strong>
      <span>{about}</span>
    </button>
  );
}

/** The switches for a table: what may lie over what, what snaps, and how large it may be. */
function TitleSettings({ onClose, capture }: { onClose(): void; capture?: () => Promise<string> }) {
  const autoSnap = useTaste((s) => s.autoSnap);
  const noCollision = useTaste((s) => s.noCollision);
  const largeMap = useTaste((s) => s.largeMap);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const setLargeMap = useTaste((s) => s.setLargeMap);
  useEffect(() => {
    const escape = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      onClose();
      e.stopPropagation();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [onClose]);
  const row = (name: string, about: string, on: boolean, set: (on: boolean) => void) => (
    <section className="title-setting">
      <div className="title-setting-head">
        <h3>{name}</h3>
        <div className="segmented" role="group" aria-label={name}>
          <button aria-pressed={!on} onClick={() => set(false)}>
            关
          </button>
          <button aria-pressed={on} onClick={() => set(true)}>
            开
          </button>
        </div>
      </div>
      <p>{about}</p>
    </section>
  );
  return (
    <div className="title-modal" role="presentation">
      <section className="panel title-settings" role="dialog" aria-modal="true" aria-label="创意工坊">
        <header className="title-settings-head">
          <h2>创意工坊</h2>
          <button className="btn small quiet" onClick={onClose}>
            关闭
          </button>
        </header>
        {row(
          '无碰撞',
          noCollision ? '组件可以重叠放下。' : '组件会避开别的物体，重叠的位置放不下。',
          noCollision,
          setNoCollision,
        )}
        {row(
          '自动吸附',
          autoSnap ? '额外的同长宽组件对齐已打开；轨道端口、道路端头、贴轨、车道等原生吸附始终保留。' : '额外的同长宽对齐已关闭；轨道端口、道路端头、贴轨、车道等原生吸附始终保留。',
          autoSnap,
          setAutoSnap,
        )}
        {row(
          '大地图 mod',
          largeMap ? '桌面最大可达 9600 × 9600 mm。' : '桌面最大可达 4800 × 4800 mm；打开可到 9600 × 9600 mm。',
          largeMap,
          setLargeMap,
        )}
        <section className="title-setting">
          <div className="title-setting-head">
            <h3>实时壁纸</h3>
          </div>
          <LiveWallpaperButtons />
        </section>
        <section className="title-setting">
          <div className="title-setting-head">
            <h3>静态壁纸</h3>
          </div>
          <WallpaperButtons capture={capture} />
        </section>
      </section>
    </div>
  );
}

/** Pick two different official samples for the two live title scenes. */
function twoTitleSamples(): [string, string] {
  const pool = SAMPLES.map((sample) => sample.id);
  const first = pool[Math.floor(Math.random() * pool.length)] ?? '';
  const rest = pool.filter((id) => id !== first);
  const second = rest[Math.floor(Math.random() * rest.length)] ?? first;
  return [first, second];
}

/** The page before the table: two live scenes run behind the title; they crossfade every 20 seconds. */
export function TitleScreen({ onEnter, bare, view, hold }: { onEnter(): void; bare?: boolean; view?: Seat; hold?: number }) {
  const [settings, setSettings] = useState(false);
  const [front, setFront] = useState(0);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState<[boolean, boolean]>([false, false]);
  const [initialIds] = useState<[string, string]>(() => twoTitleSamples());
  const ids = useRef<[string, string]>(initialIds);
  const frontRef = useRef(0);
  const picture = useRef<((picture: string) => void) | null>(null);
  const frames = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)];
  const frameParams = new URLSearchParams({ 'title-scene': '1' });
  if (bare) frameParams.set('wallpaper', '1');
  if (view) frameParams.set('view', view);
  const frameUrl = new URL(`index.html?${frameParams.toString()}`, location.href).href;

  // Each iframe has its own store and simulation; tell it which official sample to play.
  useEffect(() => {
    const send = (slot: number, id: string): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-sample', id }, '*');
    };
    const show = (slot: number, on: boolean): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-render', on }, '*');
    };
    const onMessage = (event: MessageEvent): void => {
      if (event.data?.type === 'title-picture') {
        const done = picture.current;
        picture.current = null;
        done?.(typeof event.data.data === 'string' ? event.data.data : '');
        return;
      }
      if (event.data?.type !== 'title-scene-ready') return;
      const slot = frames.findIndex((frame) => frame.current?.contentWindow === event.source);
      if (slot < 0) return;
      send(slot, ids.current[slot]);
      show(slot, slot === 0);
      setLoaded(([first, second]) => {
        const next: [boolean, boolean] = slot === 0 ? [true, second] : [first, true];
        return next[0] === first && next[1] === second ? [first, second] : next;
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const captureTitle = (): Promise<string> =>
    new Promise((resolve) => {
      if (!ready) {
        resolve('');
        return;
      }
      const frame = frames[frontRef.current].current;
      if (!frame?.contentWindow) {
        resolve('');
        return;
      }
      picture.current = resolve;
      frame.contentWindow.postMessage({ type: 'title-picture' }, '*');
      window.setTimeout(() => {
        if (picture.current === resolve) {
          picture.current = null;
          resolve('');
        }
      }, 3000);
    });

  // The loaders stay for 20 seconds after both scenes are ready.
  useEffect(() => {
    if (!loaded[0] || !loaded[1]) return;
    const timer = window.setTimeout(() => setReady(true), hold ?? (bare ? 1500 : 20_000));
    return () => window.clearTimeout(timer);
  }, [loaded, hold, bare]);

  // Alternate the two live scenes. The hidden one gets its next sample 20 seconds before it is shown.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let timer = 0;
    let after = 0;
    const send = (slot: number, id: string): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-sample', id }, '*');
    };
    const show = (slot: number, on: boolean): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-render', on }, '*');
    };
    const nextScene = (): void => {
      const next = 1 - frontRef.current;
      // Let the already-simulating scene draw a fresh picture before the crossfade begins.
      show(next, true);
      after = window.setTimeout(() => {
        if (cancelled) return;
        frontRef.current = next;
        setFront(next);
        after = window.setTimeout(() => {
          if (cancelled) return;
          const old = 1 - next;
          show(old, false);
          const pool = SAMPLES.filter((sample) => !ids.current.includes(sample.id));
          const pick = pool[Math.floor(Math.random() * pool.length)] ?? SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
          if (!pick) return;
          ids.current[old] = pick.id;
          send(old, pick.id);
          timer = window.setTimeout(nextScene, 20_000);
        }, 800);
      }, 200);
    };
    timer = window.setTimeout(nextScene, 20_000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(after);
    };
  }, [ready]);

  const exit = (): void => {
    const bridge = (globalThis as { AndroidBridge?: { exitApp?(): void } }).AndroidBridge;
    if (bridge?.exitApp) bridge.exitApp();
    else window.close();
  };

  return (
    <div className="title-screen" role="dialog" aria-label="标题页">
      {!ready && (
        <div className="title-prelude">
          <p className="laying">正在摆桌子……</p>
        </div>
      )}
      <div className="title-backdrop">
        {[0, 1].map((slot) => (
          <iframe
            key={slot}
            ref={frames[slot]}
            className="title-frame"
            data-front={front === slot || undefined}
            src={frameUrl}
            title="标题页沙盘"
            onLoad={() => frames[slot].current?.contentWindow?.postMessage({ type: 'title-scene-hello' }, '*')}
          />
        ))}
      </div>
      {!bare && (
        <>
          <div className="title-scene-note">桌上的一段铁道</div>
          <div className="title-side">
            <section className="title-card">
              <div className="title-brand">
                <div>
                  <h1>火车沙盘</h1>
                  <p className="title-version">APK {version}.v{iteration.trim().padStart(3, '0')}</p>
                </div>
                <Logo />
              </div>
            </section>
            <nav className="title-menu" aria-label="开始">
            <Choice
              name="新开沙盘"
              about="从空沙盘开始"
              primary
              onClick={() => {
                newSandbox();
                onEnter();
              }}
            />
            <Choice
              name="继续旅程"
              about="从缓存继续"
              onClick={() => {
                continueSandbox();
                onEnter();
              }}
            />
            <Choice name="创意工坊" about="无碰撞 / 自动吸附 / 大地图 mod / 壁纸" onClick={() => setSettings(true)} />
            <Choice name="结束模拟" about="退出游戏" quit onClick={exit} />
            </nav>
          </div>
          {settings && <TitleSettings onClose={() => setSettings(false)} capture={ready ? captureTitle : undefined} />}
        </>
      )}

    </div>
  );
}
