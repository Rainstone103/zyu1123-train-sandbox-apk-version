import { type ReactNode, StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { expose } from './app/debug';
import { sim } from './app/fleet';
import { useStore } from './app/store';
import { startAutosave } from './app/store/autosave';
import { startTitleDemo } from './app/title';
import { startSound } from './sound';
import { startHeyboxContainer } from './heybox/container';
import { startHeyboxOrientation } from './heybox/orientation';
import { App } from './ui/App';
import { NoPicture } from './ui/NoPicture';
import './ui/styles/index.css';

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
  startHeyboxContainer();
  startHeyboxOrientation();
  startAutosave();
  void useStore.getState().lookAgain();
  startSound();
  startTitleDemo();
  expose({ useStore, sim });
  // Handles for poking at the running app from a debugger, when the page is opened with ?debug.
  if (new URLSearchParams(location.search).has('debug')) {
    (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim } }).__trainSandbox = { useStore, sim };
  }
  show(<App />);
} else {
  show(<NoPicture />);
}

// The handwritten font is ~0.6 MB of glyphs. It is not worth blocking the first picture for it:
// the page falls back to the system Kai font for a moment, and the package loads it idle.
const loadFonts = (): void => {
  void import('cn-fontsource-yozai-regular/font.css').catch(() => {});
};
const whenIdle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number })
  .requestIdleCallback;
if (typeof whenIdle === 'function') whenIdle(loadFonts, { timeout: 3000 });
else window.setTimeout(loadFonts, 1200);
