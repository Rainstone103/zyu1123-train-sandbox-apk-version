import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'cn-fontsource-yozai-regular/font.css';
import { expose } from './app/debug';
import { sim } from './app/fleet';
import { useStore } from './app/store';
import { startAutosave } from './app/store/autosave';
import { titleRender } from './app/titleRender';
import { loadTitleSample, setTitleSeat, startTitleDemo } from './app/title';
import { startSound } from './sound';
import { Scene } from './scene/Scene';
import { takeSnapshot } from './scene/Snapshot';
import { InkFilters } from './ui/InkFilters';
import { App } from './ui/App';
import { NoPicture } from './ui/NoPicture';
import './ui/styles/index.css';

const show = (what: ReactNode): void => createRoot(document.getElementById('root')!).render(<StrictMode>{what}</StrictMode>);

// three.js needs a graphics card, or something that does its work
if (document.createElement('canvas').getContext('webgl2')) {
  const params = new URLSearchParams(location.search);
  const requestedView = params.get('view');
  if (params.has('title-scene')) {
    // This document is one of the two scenes behind the title page. It has its own store and simulation.
    document.documentElement.classList.add('title-scene');
    if (requestedView === 'cab' || requestedView === 'beside' || requestedView === 'table') setTitleSeat(requestedView);
    titleRender.on = false;
    startTitleDemo();
    window.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type === 'title-sample' && typeof event.data.id === 'string') loadTitleSample(event.data.id);
      else if (event.data?.type === 'title-render' && typeof event.data.on === 'boolean') titleRender.on = event.data.on;
      else if (event.data?.type === 'title-picture') {
        void takeSnapshot().then((picture) => window.parent.postMessage({ type: 'title-picture', data: picture }, '*'));
      }
      else if (event.data?.type === 'title-scene-hello') window.parent.postMessage({ type: 'title-scene-ready' }, '*');
    });
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <div className="app title-scene">
          <InkFilters />
          <Scene />
        </div>
      </StrictMode>,
    );
    requestAnimationFrame(() => window.parent.postMessage({ type: 'title-scene-ready' }, '*'));
  } else if (params.has('wallpaper')) {
    // The live wallpaper has one fixed running scene; it does not switch samples by itself.
    const view = requestedView === 'cab' || requestedView === 'table' ? requestedView : 'beside';
    setTitleSeat(view);
    document.documentElement.classList.add('wallpaper');
    startTitleDemo();
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <div className="app wallpaper">
          <InkFilters />
          <Scene />
        </div>
      </StrictMode>,
    );
  } else {
    startAutosave();
    void useStore.getState().lookAgain();
    startSound();
    expose({ useStore, sim });
    // The Android shell hands files that were opened or shared with the app over to the page.
    (globalThis as { __androidImport?: (files: { name: string; text: string }[]) => void }).__androidImport = (files) =>
      useStore.getState().bringIn(files);
    // Handles for poking at the running app from a debugger, when the page is opened with ?debug.
    if (new URLSearchParams(location.search).has('debug')) {
      (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim } }).__trainSandbox = { useStore, sim };
    }
    show(<App />);
  }
} else {
  show(<NoPicture />);
}
