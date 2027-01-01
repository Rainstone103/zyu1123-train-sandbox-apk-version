import toyVersion from '../../toy-version.txt?raw';
import { useEffect, useState } from 'react';
import { useStore } from '../app/store';
import { continueSandbox, newSandbox, nextTitleDemo, prepareNextTitleDemo, startTitleDemo } from '../app/title';
import { runSim } from '../app/sim';
import { useTaste } from '../app/taste';
import { isTouchDevice } from '../toy/sdk';
import { takeSnapshot } from '../scene/Snapshot';
import { WallpaperButtons } from './WallpaperButtons';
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
function TitleSettings({ onClose, capture }: { onClose(): void; capture?: () => Promise<string> }) {
  const touch = isTouchDevice();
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
          touch
            ? noCollision
              ? '组件可以重叠放下。'
              : '组件会避开别的物体，重叠的位置放不下。'
            : '桌面版不支持无碰撞；点按开关会提示“不支持该版本”。',
          touch && noCollision,
          touch ? setNoCollision : () => useStore.getState().notify('不支持该版本'),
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
            <h3>壁纸</h3>
          </div>
          <WallpaperButtons capture={capture} />
        </section>
      </section>
    </div>
  );
}

/** The page before the table: the table that is in the cache is still seen and still moves behind it. */
export function TitleScreen({ onEnter }: { onEnter(): void }) {
  const [settings, setSettings] = useState(false);
  const [ready, setReady] = useState(false);
  const [fade, setFade] = useState(false);
  // The first sandbox is built and running at once; its loading message stays for 15 s.
  useEffect(() => {
    startTitleDemo();
    let cancelled = false;
    let poll = 0;
    let min = 0;
    const release = (): void => {
      if (cancelled) return;
      if (!document.querySelector('.scene[data-drawn]')) {
        poll = window.setTimeout(release, 100);
        return;
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!cancelled) setReady(true);
        }),
      );
    };
    min = window.setTimeout(release, 20_000);
    return () => {
      cancelled = true;
      window.clearTimeout(min);
      window.clearTimeout(poll);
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
          // Let the next scene run for 20 seconds behind the curtain before it is seen.
          runSim(20);
          // Stay covered until the new seat and simulation have been drawn for a moment.
          settle = window.setTimeout(() => {
            setFade(false);
            schedule();
          }, 200);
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

  return (
    <div className="title-screen" role="dialog" aria-label="标题页">
      {!ready && (
        <div className="title-prelude">
          <p className="laying">正在摆桌子……</p>
        </div>
      )}
      <div className="title-fade" data-on={fade || undefined} aria-hidden />
      <div className="title-scene-note">桌上的一段铁道</div>
      <div className="title-side">
        <section className="title-card">
          <div className="title-brand">
            <div>
              <h1>火车沙盘</h1>
              <p className="title-version">Toy {toyVersion.trim()}</p>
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
        </nav>
      </div>
      {settings && <TitleSettings onClose={() => setSettings(false)} capture={ready ? takeSnapshot : undefined} />}
    </div>
  );
}
