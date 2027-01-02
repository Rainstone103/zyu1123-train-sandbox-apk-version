import { useTaste } from '../app/taste';
import { useState } from 'react';
import { t } from '../lang';
import { usePace } from '../scene/drawing/pacing';
import { performanceLabel } from '../app/device';
import { CHOICES, type Choice } from '../scene/drawing/quality';
import { Slip } from './Slip';
import { QUALITIES } from './labels';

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
  const choose = usePace((s) => s.choose);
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
      <p>{ABOUT[choice]}</p>
      <p>{score === null ? '正在检测本机性能……' : `本机性能评分：${score}/100（${performanceLabel(score)}）。画质现在是手动选择，自动画质已移除。`}</p>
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


/** Export the recent APK logs through the system save dialog. */
function Logs() {
  const [status, setStatus] = useState('');
  const exportLogs = (): void => {
    const bridge = (globalThis as { AndroidBridge?: { readLogs?: () => string; saveFile?: (name: string, mime: string, text: string) => boolean } }).AndroidBridge;
    if (!bridge?.readLogs || !bridge.saveFile) {
      setStatus('日志文件只在 Android APK 中存在。');
      return;
    }
    try {
      const text = bridge.readLogs();
      const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
      bridge.saveFile(`train-sandbox-logs-${stamp}.txt`, 'text/plain', text);
      setStatus('已打开系统保存对话框。');
    } catch {
      setStatus('读取日志失败。');
    }
  };
  return (
    <section className="setting">
      <h3>{t('日志')}</h3>
      <button className="btn quiet" onClick={exportLogs}>
        {t('导出日志')}
      </button>
      <p>{status || t('只保留最近 5 次打开；可导出为文本文件。')}</p>
    </section>
  );
}

/** What can be had another way, and is kept for the next time. */
export function Settings() {
  return (
    <Slip name={t('设置')} title={t('画质、道岔指示')}>
      <Quality />
      <Points />
      <Logs />
    </Slip>
  );
}
