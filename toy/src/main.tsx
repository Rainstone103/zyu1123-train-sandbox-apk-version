import { type ReactNode, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { expose } from './app/debug';
import { sim } from './app/fleet';
import { useStore } from './app/store';
import { startAutosave } from './app/store/autosave';
import { startAiTables } from './app/aiTables';
import { useDispatcher } from './app/dispatcher';
import { startTitleDemo } from './app/title';
import { startSound } from './sound';
import { flushToyCloud, startToyCloud } from './toy/cloud';
import { startToyContainer } from './toy/container';
import { startToyOrientation } from './toy/orientation';
import { App } from './ui/App';
import { NoPicture } from './ui/NoPicture';
import './ui/styles/index.css';

// The timetable belongs to the layout that was restored at startup.
useDispatcher.getState().load(useStore.getState().layout.dispatcher);

/** Remove the inline loading card only once React has actually put something on screen. */
function Mounted({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.getElementById('boot')?.remove();
  }, []);
  return <>{children}</>;
}

const show = (what: ReactNode): void =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Mounted>{what}</Mounted>
    </StrictMode>,
  );

// three.js needs a graphics card, or something that does its work
if (document.createElement('canvas').getContext('webgl2')) {
  startToyContainer();
  startToyOrientation();
  startAutosave();
  void useStore.getState().lookAgain();
  startSound();
  startAiTables();
  startToyCloud();
  startTitleDemo();
  expose({ useStore, sim });
  // Handles for poking at the running app from a debugger, when the page is opened with ?debug.
  if (new URLSearchParams(location.search).has('debug') || window.__TOY_TEST__ === true) {
    (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim } }).__trainSandbox = { useStore, sim };
    (globalThis as { __trainToyCloud?: { flush: typeof flushToyCloud } }).__trainToyCloud = { flush: flushToyCloud };
  }
  show(<App />);
} else {
  show(<NoPicture />);
}

// The handwritten font is ~0.6 MB of glyphs. It is not worth blocking the first picture for it:
// the page falls back to the system Kai font for a moment, and the Toy package loads it idle.
const loadFonts = (): void => {
  void import('cn-fontsource-yozai-regular/font.css').catch(() => {});
};
const whenIdle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number })
  .requestIdleCallback;
if (typeof whenIdle === 'function') whenIdle(loadFonts, { timeout: 3000 });
else window.setTimeout(loadFonts, 1200);
