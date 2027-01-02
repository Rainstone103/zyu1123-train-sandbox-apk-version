import iteration from '../../android/iteration.txt?raw';
import { version } from '../../package.json';
import { useEffect, useMemo, useRef, useState } from 'react';
import { measureDevice } from '../app/device';
import { differentAir, randomAir } from '../app/air';
import type { Air } from '../core/air';
import { hasPlayed } from '../app/firstRun';
import { SIMPLE_BUILD } from '../app/variant';
import { continueSandbox, newSandbox } from '../app/title';
import { useTaste } from '../app/taste';
import { SAMPLES } from '../core/samples';
import type { Seat } from '../app/store/state';
import { Logo } from './TopBar';
import { LiveWallpaperButtons } from './LiveWallpaperButtons';
import { NativeOnlyButton } from './NativeOnlyButton';
import title1 from './assets/title/title-1.webp';
import title2 from './assets/title/title-2.webp';
import title3 from './assets/title/title-3.webp';
import title4 from './assets/title/title-4.webp';
import title5 from './assets/title/title-5.webp';
import title6 from './assets/title/title-6.webp';
import title7 from './assets/title/title-7.webp';
import title8 from './assets/title/title-8.webp';

/** The title stills: 1, 5 and 7 were chosen by the maintainer; the other five are scenes from this version. */
const TITLE_SLIDES = [title1, title2, title3, title4, title5, title6, title7, title8];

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
  const aiSandbox = useTaste((s) => s.aiSandbox);
  const wallpaper = useTaste((s) => s.wallpaper);
  const headTurn = useTaste((s) => s.headTurn);
  const viewLift = useTaste((s) => s.viewLift);
  const railSound = useTaste((s) => s.railSound);
  const doppler = useTaste((s) => s.doppler);
  const livingCity = useTaste((s) => s.livingCity);
  const dispatcher = useTaste((s) => s.dispatcher);
  const flushTopbar = useTaste((s) => s.flushTopbar);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const setAiSandbox = useTaste((s) => s.setAiSandbox);
  const setWallpaper = useTaste((s) => s.setWallpaper);
  const setHeadTurn = useTaste((s) => s.setHeadTurn);
  const setViewLift = useTaste((s) => s.setViewLift);
  const setRailSound = useTaste((s) => s.setRailSound);
  const setDoppler = useTaste((s) => s.setDoppler);
  const setLivingCity = useTaste((s) => s.setLivingCity);
  const setDispatcher = useTaste((s) => s.setDispatcher);
  const setFlushTopbar = useTaste((s) => s.setFlushTopbar);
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
            禁用
          </button>
          <button aria-pressed={on} onClick={() => set(true)}>
            启用
          </button>
        </div>
      </div>
      <p>{about}</p>
    </section>
  );
  return (
    <div className="title-modal" role="presentation">
      <section className="panel title-settings" role="dialog" aria-modal="true" aria-label="模组设置">
        <header className="title-settings-head">
          <h2>模组设置</h2>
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
        {!SIMPLE_BUILD && row('AI沙盘', aiSandbox ? '布局里显示 AI 模型设计的沙盘页签。' : '布局里不显示 AI 沙盘页签。', aiSandbox, setAiSandbox)}
        {row('壁纸', wallpaper ? '实时壁纸可用，并显示视角、帧率、画质和安装按钮。' : '实时壁纸停用，不显示安装按钮；实时壁纸页也不再画桌面。', wallpaper, setWallpaper)}
        {wallpaper && (
          <section className="title-setting">
            <div className="title-setting-head">
              <h3>实时壁纸</h3>
            </div>
            <LiveWallpaperButtons configure />
          </section>
        )}
        {row(
          '驾驶舱转头',
          headTurn ? '官方 1.3 的驾驶舱转头：拖动、WASD 或双击可转头回正。' : '关掉后恢复 1.2 的固定前方视角，不能转头。',
          headTurn,
          setHeadTurn,
        )}
        {row('前方视角抬高', viewLift ? '前方/驾驶舱视角比官方 1.3 高 0.25 倍。' : '使用官方 1.3 的驾驶舱视角高度。', viewLift, setViewLift)}
        {row('轮轨声', railSound ? '以常见的轨缝“咣当”声为主，不持续滚轮声。' : '使用官方 1.3 的连续轮轨滚动声。', railSound, setRailSound)}
        {row('鸣笛多普勒', doppler ? '鸣笛按列车相对听者的速度变调。' : '鸣笛保持官方 1.3 的固定音高。', doppler, setDoppler)}
        {row('顶栏贴顶', flushTopbar ? '上方选项栏贴到屏幕最顶端，减少遮挡；关闭后恢复原来的 14px 边距。' : '上方选项栏保留原来的 14px 边距。', flushTopbar, setFlushTopbar)}
        {row('调度员', dispatcher ? '给站台/股道起名编号，按时刻表自动调速、运行、折返和出入库；假设所有车支持 GOA4。关闭后立即交回原生手动（GOA2）。' : '不启用调度员：车辆保持原生手动控制。', dispatcher, setDispatcher)}
        {row('活城市', livingCity ? '造景里的车、船和行人按各自 AI 活动；低端机不启用；精细画质掉到 60fps 以下时依次暂停行人、船、车；只在运转模式生效，进入搭建或退出即还原。' : '不使用活城市：车、船和行人保持原样。', livingCity, setLivingCity)}
        <section className="title-setting">
          <div className="title-setting-head">
            <h3>标题页面</h3>
          </div>
          <NativeOnlyButton />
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

/** A small attribution note for the first fifteen seconds of the title page, never shown once the table is open. */
function PortNotice() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(false), 15_000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!open) return null;
  return (
    <aside className="title-notice" role="note">
      <p>
        该版本为&lt;<span className="title-notice-name">花雨桐</span>&gt;<span className="title-notice-red">免费</span>移植的APK版本
      </p>
      <p>原作者为&lt;<span className="title-notice-name">微积分小学二年级就会</span>&gt;</p>
      <p>如从其他渠道获取，请举报</p>
    </aside>
  );
}

/** The page before the table. It starts with eight scene stills, three seconds each.
 *  The first loaded scene replaces them: high gets v40's two live iframes, medium v24's one scene.
 *  Low stays on the stills forever, so it never starts a title WebGL scene. */
export function TitleScreen({ onEnter, bare, view }: { onEnter(): void; bare?: boolean; view?: Seat }) {
  const performance = useMemo(() => measureDevice(), []);
  const mode = SIMPLE_BUILD ? 'carousel' : performance.tier === 'high' ? 'dual' : performance.tier === 'medium' ? 'single' : 'carousel';
  const [settings, setSettings] = useState(false);
  const [front, setFront] = useState(0);
  const [slide, setSlide] = useState(0);
  const [loaded, setLoaded] = useState<[boolean, boolean]>([false, false]);
  const [settled, setSettled] = useState<[boolean, boolean]>([false, false]);
  const [initialIds] = useState<[string, string]>(() => twoTitleSamples());
  const [initialAirs] = useState<[Air, Air]>(() => {
    const first = randomAir();
    return [first, differentAir(first)];
  });
  const ids = useRef<[string, string]>(initialIds);
  const airs = useRef<[Air, Air]>(initialAirs);
  const frontRef = useRef(0);
  const frames = [useRef<HTMLIFrameElement>(null), useRef<HTMLIFrameElement>(null)];
  const frameParams = new URLSearchParams({ 'title-scene': '1' });
  if (bare) frameParams.set('wallpaper', '1');
  if (view) frameParams.set('view', view);
  const frameUrl = new URL(`index.html?${frameParams.toString()}`, location.href).href;

  // Each iframe has its own store and simulation; tell it which official sample to play.
  useEffect(() => {
    const send = (slot: number, id: string): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-sample', id, air: airs.current[slot] }, '*');
    };
    const show = (slot: number, on: boolean): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-render', on }, '*');
    };
    const onMessage = (event: MessageEvent): void => {
      if (event.data?.type !== 'title-scene-ready' && event.data?.type !== 'title-scene-settled') return;
      const slot = frames.findIndex((frame) => frame.current?.contentWindow === event.source);
      if (slot < 0) return;
      if (event.data.type === 'title-scene-settled') {
        setSettled(([first, second]) => {
          const next: [boolean, boolean] = slot === 0 ? [true, second] : [first, true];
          return next[0] === first && next[1] === second ? [first, second] : next;
        });
        return;
      }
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

  // The first scene must be loaded, drawn and back at 60 frames before it replaces the stills.
  const live = mode !== 'carousel' && loaded[0] && settled[0];

  // While the live title is not ready, the eight stills cycle every three seconds.
  useEffect(() => {
    if (live) return;
    const timer = window.setInterval(() => setSlide((one) => (one + 1) % TITLE_SLIDES.length), 3000);
    return () => window.clearInterval(timer);
  }, [live]);

  // The single v24 scene gets a new weather and hour every 20 seconds; the dual v40 scenes already change with each sample.
  useEffect(() => {
    if (mode !== 'single' || !live) return;
    const timer = window.setInterval(() => {
      const next = differentAir(airs.current[0]);
      airs.current[0] = next;
      frames[0].current?.contentWindow?.postMessage({ type: 'title-air', air: next }, '*');
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [mode, live]);

  // Alternate the two live scenes of v40. The hidden one gets its next sample 20 seconds before it is shown.
  useEffect(() => {
    if (mode !== 'dual' || !loaded[0] || !loaded[1] || !settled[0]) return;
    let cancelled = false;
    let timer = 0;
    let after = 0;
    const send = (slot: number, id: string): void => {
      frames[slot].current?.contentWindow?.postMessage({ type: 'title-sample', id, air: airs.current[slot] }, '*');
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
          airs.current[old] = differentAir(airs.current[next]);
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
  }, [mode, loaded, settled]);

  const exit = (): void => {
    const bridge = (globalThis as { AndroidBridge?: { exitApp?(): void } }).AndroidBridge;
    if (bridge?.exitApp) bridge.exitApp();
    else window.close();
  };

  return (
    <div className="title-screen" role="dialog" aria-label="标题页">
      <div className="title-backdrop">
        {mode !== 'carousel' &&
          (mode === 'dual' ? [0, 1] : [0]).map((slot) => (
            <iframe
              key={slot}
              ref={frames[slot]}
              className="title-frame"
              data-front={live && (mode === 'single' || front === slot) || undefined}
              src={frameUrl}
              title="标题页沙盘"
              onLoad={() => frames[slot].current?.contentWindow?.postMessage({ type: 'title-scene-hello' }, '*')}
            />
          ))}
        <div className="title-carousel" data-live={live || undefined} aria-hidden>
          {TITLE_SLIDES.map((still, at) => (
            <img key={at} src={still} data-on={at === slide || undefined} alt="" />
          ))}
        </div>
      </div>
      {!bare && (
        <>
          <div className="title-scene-note">桌上的一段铁道</div>
          <PortNotice />
          <div className="title-side">
            <section className="title-card">
              <div className="title-brand">
                <div>
                  <h1>火车沙盘</h1>
                  <p className="title-version">APK {version}.v{iteration.trim().padStart(3, '0')}{SIMPLE_BUILD ? ' · 简易版' : ''}</p>
                </div>
                <Logo />
              </div>
            </section>
            <nav className="title-menu" aria-label="开始">
            <Choice
              name="新开沙盘"
              about={hasPlayed() ? '从空沙盘开始' : '首次打开：导入默认示例'}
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
            <Choice name="创意工坊" about="模组开关 / 实时壁纸 / 标题页面" onClick={() => setSettings(true)} />
            <Choice name="结束模拟" about="退出游戏" quit onClick={exit} />
            </nav>
          </div>
          {settings && <TitleSettings onClose={() => setSettings(false)}  />}
        </>
      )}

    </div>
  );
}
