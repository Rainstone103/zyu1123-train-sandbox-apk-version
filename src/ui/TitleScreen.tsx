import iteration from '../../android/iteration.txt?raw';
import { version } from '../../package.json';
import { useEffect, useRef, useState } from 'react';
import { continueSandbox, newSandbox, nextTitleDemo, prepareNextTitleDemo, startTitleDemo } from '../app/title';
import { useTaste } from '../app/taste';
import { Logo } from './TopBar';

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
function TitleSettings({ onClose }: { onClose(): void }) {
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
      </section>
    </div>
  );
}

/** The page before the table: the table that is in the cache is still seen and still moves behind it. */
export function TitleScreen({ onEnter }: { onEnter(): void }) {
  const [settings, setSettings] = useState(false);
  const [ready, setReady] = useState(false);
  const [fade, setFade] = useState(false);
  const [intro, setIntro] = useState<'loading' | 'out' | 'done'>('loading');
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoOn, setVideoOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // The first sandbox is built and running at once; the title waits for the scene and for the 15 s preload.
  useEffect(() => {
    startTitleDemo();
    let cancelled = false;
    let poll = 0;
    let fade = 0;
    let min = 0;
    const release = (): void => {
      if (cancelled) return;
      if (!document.querySelector('.scene[data-drawn]')) {
        poll = window.setTimeout(release, 100);
        return;
      }
      // Let the camera and the running trains take their first frames behind the film.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (cancelled) return;
          setIntro('out');
          fade = window.setTimeout(() => {
            if (cancelled) return;
            setIntro('done');
            setVideoSrc(null);
            setReady(true);
          }, 900);
        }),
      );
    };
    min = window.setTimeout(release, 15_000);
    return () => {
      cancelled = true;
      window.clearTimeout(min);
      window.clearTimeout(poll);
      window.clearTimeout(fade);
    };
  }, []);

  // Fetch the film once into a blob, so the WebView does not have to seek in an asset stream.
  useEffect(() => {
    let live = true;
    let url = '';
    fetch('/intro.mp4')
      .then((response) => {
        if (!response.ok) throw new Error('intro');
        return response.arrayBuffer();
      })
      .then((buffer) => {
        if (!live) return;
        url = URL.createObjectURL(new Blob([buffer], { type: 'video/mp4' }));
        setVideoSrc(url);
      })
      .catch(() => {});
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let built = 0;
    let swap = 0;
    let settle = 0;
    let timer = 0;
    const schedule = (): void => {
      // The next scene is ready a whole title segment (15 s) before it is needed.
      built = window.setTimeout(prepareNextTitleDemo, 0);
      timer = window.setTimeout(() => {
        setFade(true);
        swap = window.setTimeout(() => {
          nextTitleDemo();
          // Stay covered until the new seat and simulation have been drawn for a moment.
          settle = window.setTimeout(() => {
            setFade(false);
            schedule();
          }, 120);
        }, 600);
      }, 15_000);
    };
    schedule();
    return () => {
      window.clearTimeout(built);
      window.clearTimeout(timer);
      window.clearTimeout(swap);
      window.clearTimeout(settle);
    };
  }, [ready]);

  const exit = (): void => {
    const bridge = (globalThis as { AndroidBridge?: { exitApp?(): void } }).AndroidBridge;
    if (bridge?.exitApp) bridge.exitApp();
    else window.close();
  };

  return (
    <div className="title-screen" role="dialog" aria-label="标题页">
      <div className="title-fade" data-on={fade || undefined} aria-hidden />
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
        <Choice name="创意工坊" about="无碰撞 / 自动吸附 / 大地图 mod" onClick={() => setSettings(true)} />
        <Choice name="结束模拟" about="退出游戏" quit onClick={exit} />
        </nav>
      </div>
      {intro !== 'done' && (
        <div className="title-intro" data-in={videoOn || undefined} data-out={intro === 'out' || undefined} aria-hidden>
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            loop
            preload="auto"
            src={videoSrc ?? undefined}
            onLoadedData={() => {
              setVideoOn(true);
              void videoRef.current?.play().catch(() => {});
            }}
            onPlaying={() => setVideoOn(true)}
          />
        </div>
      )}
      {settings && <TitleSettings onClose={() => setSettings(false)} />}
    </div>
  );
}
