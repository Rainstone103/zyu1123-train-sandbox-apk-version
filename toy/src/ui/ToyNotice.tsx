import { useEffect, useRef, useState } from 'react';
import { inToyPage, toySdk } from '../toy/sdk';

/** Shown once per browser session, and only after the page is actually lying on its side. */
const SEEN_KEY = 'train-sandbox:toy-notice:v1';

function lyingSideways(): boolean {
  const w = window.innerWidth || document.documentElement.clientWidth || 0;
  const h = window.innerHeight || document.documentElement.clientHeight || 0;
  return w > 0 && h > 0 && w >= h;
}

/**
 * The carry-over notice. It is deliberately not a link: Toy does not let a work navigate off
 * bilibili.com, so the repository is written out as selectable plain text instead.
 */
export function ToyNotice() {
  const [open, setOpen] = useState(false);
  const go = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!inToyPage()) return;
    try {
      if (sessionStorage.getItem(SEEN_KEY) === '1') return;
    } catch {
      // No session storage: the notice can still be shown for this page view.
    }

    let stopped = false;
    let unsubscribe: (() => void) | void;
    const timers: number[] = [];
    const stop = (): void => {
      if (stopped) return;
      stopped = true;
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
      for (const timer of timers) window.clearTimeout(timer);
      if (typeof unsubscribe === 'function') {
        try {
          unsubscribe();
        } catch {
          // The host may already have released it.
        }
      }
    };
    function check(): void {
      if (stopped || !lyingSideways()) return;
      stop();
      setOpen(true);
    }

    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    const sdk = toySdk();
    if (sdk && typeof sdk.onContainerChange === 'function') {
      try {
        unsubscribe = sdk.onContainerChange(check);
      } catch {
        // Subscribing is optional; resize and the two timers below still wake us.
      }
    }
    // The forced turn may finish a moment after this component mounts.
    timers.push(window.setTimeout(check, 350), window.setTimeout(check, 1300), window.setTimeout(check, 2600));
    check();
    return stop;
  }, []);

  useEffect(() => {
    if (!open) return;
    go.current?.focus({ preventScroll: true });
    // The game's keyboard shortcuts listen on the window. A notice in front must not let
    // Return or arrow keys drive a train behind it.
    const guard = (event: KeyboardEvent): void => {
      if (event.target instanceof Element && event.target.closest('.toy-notice-card')) return;
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', guard, true);
    return () => window.removeEventListener('keydown', guard, true);
  }, [open]);

  if (!open) return null;

  const close = (): void => {
    setOpen(false);
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Fine: it will simply be shown again next time.
    }
  };

  return (
    <div className="toy-notice-scrim">
      <section className="toy-notice-card" role="dialog" aria-modal="true" aria-labelledby="toy-notice-title">
        <p className="toy-notice-kicker">B站 Toy · 搬运说明</p>
        <h2 id="toy-notice-title">先说明白，再开始搭</h2>
        <ol className="toy-notice-list">
          <li>
            本作品为 B站 UID <strong>175974006</strong> 原创，原版已在 GitHub 开源；本 Toy 版本由 AI 搬运并适配，不是官方版本。
          </li>
          <li>
            本搬运版源码已在 GitHub 开源：
            <code className="toy-notice-code">Rainstone103/zyu1123-train-sandbox-apk-version</code>，分支{' '}
            <code className="toy-notice-code">Btoy-version</code>。
          </li>
          <li>画面上的水印是 B站 为溯源违规内容添加的，原作者和搬运者都无法撤销。</li>
          <li>
            本作品版权及最终解释权归原作者（B站 UID <strong>175974006</strong>）所有，欢迎去体验原版。
          </li>
        </ol>
        <p className="toy-notice-note">原版采用 PolyForm Noncommercial 1.0.0 许可；本搬运版仅作非商业分发。</p>
        <button ref={go} type="button" className="toy-notice-go" onClick={close}>
          我知道了，开始搭建
        </button>
      </section>
    </div>
  );
}
