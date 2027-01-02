import heyboxVersion from '../../heybox-version.txt?raw';
import { useEffect, useState } from 'react';
import { useStore } from '../app/store';
import { continueSandbox, newSandbox } from '../app/title';
import { hasPlayed } from '../app/firstRun';
import { useTaste } from '../app/taste';
import { isTouchDevice } from '../heybox/sdk';
import { Logo } from './TopBar';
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
  const touch = isTouchDevice();
  const autoSnap = useTaste((s) => s.autoSnap);
  const noCollision = useTaste((s) => s.noCollision);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  const aiSandbox = useTaste((s) => s.aiSandbox);
  const headTurn = useTaste((s) => s.headTurn);
  const viewLift = useTaste((s) => s.viewLift);
  const railSound = useTaste((s) => s.railSound);
  const doppler = useTaste((s) => s.doppler);
  const livingCity = useTaste((s) => s.livingCity);
  const setAiSandbox = useTaste((s) => s.setAiSandbox);
  const setHeadTurn = useTaste((s) => s.setHeadTurn);
  const setViewLift = useTaste((s) => s.setViewLift);
  const setRailSound = useTaste((s) => s.setRailSound);
  const setDoppler = useTaste((s) => s.setDoppler);
  const setLivingCity = useTaste((s) => s.setLivingCity);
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
        {row('AI沙盘', aiSandbox ? '布局里显示 AI 模型设计的沙盘页签。' : '布局里不显示 AI 沙盘页签。', aiSandbox, setAiSandbox)}
        {row('驾驶舱转头', headTurn ? '官方 1.3 的驾驶舱转头：拖动、WASD 或双击可转头回正。' : '关掉后恢复 1.2 的固定前方视角，不能转头。', headTurn, setHeadTurn)}
        {row('前方视角抬高', viewLift ? '前方/驾驶舱视角比官方 1.3 高 0.25 倍。' : '使用官方 1.3 的驾驶舱视角高度。', viewLift, setViewLift)}
        {row('轮轨声', railSound ? '以常见的轨缝“咣当”声为主，不持续滚轮声。' : '使用官方 1.3 的连续轮轨滚动声。', railSound, setRailSound)}
        {row('鸣笛多普勒', doppler ? '鸣笛按列车相对听者的速度变调。' : '鸣笛保持官方 1.3 的固定音高。', doppler, setDoppler)}
        {row('活城市', livingCity ? '造景里的车、船和行人按各自 AI 活动；低端机不启用；精细画质掉到 60fps 以下时依次暂停行人、船、车；只在运转模式生效，进入搭建或退出即还原。' : '不使用活城市：车、船和行人保持原样。', livingCity, setLivingCity)}
      </section>
    </div>
  );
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
        该版本为&lt;<span className="title-notice-name">花雨桐</span>&gt;<span className="title-notice-red">免费</span>移植的小黑盒小程序版本
      </p>
      <p>原作者为&lt;<span className="title-notice-name">微积分小学二年级就会</span>&gt;</p>
      <p>如从其他渠道获取，请举报</p>
    </aside>
  );
}

/** The page before the table. The Heybox mini-program cannot use iframes, so the eight scene stills
 *  cycle every three seconds, like the simple APK release. */
export function TitleScreen({ onEnter }: { onEnter(): void }) {
  const [settings, setSettings] = useState(false);
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSlide((one) => (one + 1) % TITLE_SLIDES.length), 3000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="title-screen" role="dialog" aria-label="标题页">
      <div className="title-backdrop">
        <div className="title-carousel" aria-hidden>
          {TITLE_SLIDES.map((still, at) => (
            <img key={at} src={still} data-on={at === slide || undefined} alt="" />
          ))}
        </div>
      </div>
      <div className="title-scene-note">桌上的一段铁道</div>
      <PortNotice />
      <div className="title-side">
        <section className="title-card">
          <div className="title-brand">
            <div>
              <h1>火车沙盘</h1>
              <p className="title-version">小黑盒 {heyboxVersion.trim()}</p>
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
        <Choice name="创意工坊" about="模组开关 / 高级设置" onClick={() => setSettings(true)} />
        </nav>
      </div>
      {settings && <TitleSettings onClose={() => setSettings(false)} />}
    </div>
  );
}
