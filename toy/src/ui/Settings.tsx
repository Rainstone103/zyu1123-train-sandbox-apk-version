import { useTaste } from '../app/taste';
import { useStore } from '../app/store';
import { LANGUAGES, language, nameOfLanguage, setLanguage, t, translator } from '../lang';
import { usePace } from '../scene/drawing/pacing';
import { performanceLabel } from '../app/device';
import { CHOICES, type Choice } from '../scene/drawing/quality';
import { Slip } from './Slip';
import { QUALITIES } from './labels';
import toyVersion from '../../toy-version.txt?raw';
import { isTouchDevice } from '../toy/sdk';
import { turnLandscape } from '../toy/orientation';

const AUTHOR_SPACE = 'https://space.bilibili.com/175974006';
const TOY_ITERATION = toyVersion.trim().split('.v').pop() ?? '';

const ABOUT: Record<Choice, string> = {
  auto: t('按电脑快慢自己调'),
  rough: '实时壁纸专用粗糙画质',
  smooth: t('每秒 30 帧，画得粗一点，电脑省力'),
  balanced: t('每秒 60 帧，线条和阴影稍微粗一点'),
  fine: t('线条阴影都最细，吃力时先减帧数'),
};

/** How finely everything is drawn: as whoever plays wants it, or as the computer can do it. */
function Quality() {
  const choice = usePace((s) => s.choice);
  const grade = usePace((s) => s.step.grade);
  const choose = usePace((s) => s.choose);
  const lowEnd = usePace((s) => s.lowEnd);
  const score = usePace((s) => s.score);
  return (
    <section className="setting">
      <h3>{t('画质')}</h3>
      <div className="segmented wide" role="group" aria-label={t('画质')}>
        {CHOICES.map((one) => (
          <button key={one} aria-pressed={one === choice} title={ABOUT[one]} onClick={() => one === choice || choose(one)}>
            {QUALITIES[one]}
          </button>
        ))}
      </div>
      <p>{choice === 'auto' ? t('按电脑快慢自己调，现在是{grade}', { grade: QUALITIES[grade] }) : ABOUT[choice]}</p>
      <p>{score === null ? '正在检测本机性能……' : `本机性能评分：${score}/100（${performanceLabel(score)}）。${lowEnd ? '自动模式使用流畅画质、30 帧；标题页只轮播场景图。' : score < 65 ? '自动模式使用平衡/流畅画质、60/30 帧；标题页使用单画框。' : '自动模式优先高画质、60 帧；标题页保留双画框。'}`}</p>
    </section>
  );
}

/** Whether it can be told from afar which way the points are set. */
function Points() {
  const bold = useTaste((s) => s.boldPoints);
  const setBold = useTaste((s) => s.setBoldPoints);
  return (
    <section className="setting">
      <h3>{t('醒目的道岔指示')}</h3>
      <div className="segmented wide" role="group" aria-label={t('醒目的道岔指示')}>
        <button aria-pressed={bold} onClick={() => setBold(true)}>
          {t('打开')}
        </button>
        <button aria-pressed={!bold} onClick={() => setBold(false)}>
          {t('关闭')}
        </button>
      </div>
      <p>{bold ? t('粗线是道岔现在通的方向，绿色直行，黄色拐弯，缩远了也看得清') : t('铁轨中间只留一条细线，走近了才看得清')}</p>
    </section>
  );
}

/** In what language everything is said, if there is any besides Chinese. Its heading can be read by those who do not know the one that is spoken now. */
function Language() {
  if (LANGUAGES.length < 2) return null;
  return (
    <section className="setting">
      <h3>{[...new Set([t('语言'), 'Language'])].join(' · ')}</h3>
      <div className="chips" role="group" aria-label={t('语言')}>
        {LANGUAGES.map((one) => (
          <button key={one} className="chip" lang={one} aria-pressed={one === language} onClick={() => one === language || setLanguage(one)}>
            {nameOfLanguage(one)}
          </button>
        ))}
      </div>
      <p>
        {t('换了会重新打开，桌上的东西都还在')}
        {translator && ` · ${t('翻译：{name}', { name: translator })}`}
      </p>
    </section>
  );
}

/** Two ways of laying that make a table of one's own: let a piece rest on what is near, or let everything overlap. */
function Advanced() {
  const touch = isTouchDevice();
  const autoSnap = useTaste((s) => s.autoSnap);
  const noCollision = useTaste((s) => s.noCollision);
  const setAutoSnap = useTaste((s) => s.setAutoSnap);
  const setNoCollision = useTaste((s) => s.setNoCollision);
  return (
    <section className="setting">
      <h3>高级设置</h3>
      <div className="segmented wide" role="group" aria-label="高级设置">
        <button
          aria-pressed={touch && noCollision}
          onClick={() => {
            if (!touch) {
              useStore.getState().notify('不支持该版本');
              return;
            }
            setNoCollision(!noCollision);
          }}
        >
          无碰撞
        </button>
        <button aria-pressed={autoSnap} onClick={() => setAutoSnap(!autoSnap)}>
          自动吸附
        </button>
      </div>
      <p>
        {touch && noCollision ? '组件可以重叠放下' : '组件会避开别的东西'}；{autoSnap ? '额外的同长宽组件对齐已打开' : '只保留原有的轨道端口、道路端头与贴边吸附，额外的同长宽对齐已关闭'}
      </p>
    </section>
  );
}

/** A way out of the Toy frame to the original author's space in a separate tab, never inside the iframe. */
function Author() {
  return (
    <section className="setting">
      <h3>原作者</h3>
      <a
        className="btn quiet author-home"
        href={AUTHOR_SPACE}
        target="_blank"
        rel="noopener noreferrer"
      >
        前往原作者主页
      </a>
      <p>zyu1123 · B站 UID 175974006</p>
    </section>
  );
}

/** One tap to ask the browser for fullscreen landscape again. */
function Screen() {
  return (
    <section className="setting">
      <h3>屏幕</h3>
      <button className="btn quiet screen-turn" type="button" onClick={turnLandscape}>
        转横屏
      </button>
    </section>
  );
}

/** What can be had another way, and is kept for the next time. */
export function Settings() {
  return (
    <Slip
      name={t('设置')}
      title={`${LANGUAGES.length > 1 ? t('画质、道岔指示、语言') : t('画质、道岔指示')}、高级设置、屏幕、原作者`}
      className="settings-slip"
    >
      <Quality />
      <Points />
      <Language />
      <Screen />
      <Advanced />
      <Author />
      <p className="toy-iteration">Toy 迭代号（{TOY_ITERATION}）</p>
    </Slip>
  );
}
