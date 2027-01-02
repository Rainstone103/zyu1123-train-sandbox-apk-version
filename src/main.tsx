import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'cn-fontsource-yozai-regular/font.css';
import { expose } from './app/debug';
import { sim } from './app/fleet';
import { useStore } from './app/store';
import { startAutosave } from './app/store/autosave';
import { titleRender } from './app/titleRender';
import { loadTitleSample, setTitleAir, setTitleSeat, startTitleDemo } from './app/title';
import { startSound } from './sound';
import { startAiTables } from './app/aiTables';
import { useDispatcher } from './app/dispatcher';
import { wallpaperRun } from './app/wallpaperRun';
import { FPS_OPTIONS, installFrameCap, setWallpaperQuality, type WallpaperFps } from './app/wallpaperOptions';
import { Scene } from './scene/Scene';
import { usePace } from './scene/drawing/pacing';
import { InkFilters } from './ui/InkFilters';
import { App } from './ui/App';
import { NoPicture } from './ui/NoPicture';
import './ui/styles/index.css';

// The timetable belongs to the layout that was restored at startup.
useDispatcher.getState().load(useStore.getState().layout.dispatcher);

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
      if (event.data?.type === 'title-sample' && typeof event.data.id === 'string') loadTitleSample(event.data.id, event.data.air);
      else if (event.data?.type === 'title-render' && typeof event.data.on === 'boolean') titleRender.on = event.data.on;
      else if (event.data?.type === 'title-air' && event.data.air) setTitleAir(event.data.air);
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
    // Wait until the first picture is made, and then until this title scene has actually held 60 fps.
    let settled = false;
    const watch = (): void => {
      if (settled) return;
      if (!titleRender.on || !document.querySelector('.scene[data-drawn]')) {
        requestAnimationFrame(watch);
        return;
      }
      let started = 0;
      let frames = 0;
      const measure = (now: number): void => {
        if (settled) return;
        if (!titleRender.on) {
          requestAnimationFrame(watch);
          return;
        }
        if (!started) started = now;
        frames++;
        if (now - started >= 1200) {
          const fps = (frames - 1) * 1000 / (now - started);
          if (fps >= 55) {
            settled = true;
            window.parent.postMessage({ type: 'title-scene-settled' }, '*');
          } else {
            requestAnimationFrame(watch);
          }
        } else {
          requestAnimationFrame(measure);
        }
      };
      requestAnimationFrame(measure);
    };
    requestAnimationFrame(watch);
  } else if (params.has('wallpaper')) {
    // With the live-wallpaper mod switched off the service shows only blank paper.
    let wallpaperOff = false;
    try {
      wallpaperOff = localStorage.getItem('train-sandbox:wallpaper') === 'off';
    } catch {
      // without storage the wallpaper is still allowed
    }
    if (wallpaperOff) {
      createRoot(document.getElementById('root')!).render(
        <StrictMode>
          <div className="app wallpaper" />
        </StrictMode>,
      );
    } else {
    // The live wallpaper runs the saved current scene. It keeps the chosen train and runs one fixed view.
    const view = requestedView === 'cab' || requestedView === 'table' ? requestedView : 'beside';
    const fpsParam = params.get('fps');
    const fps: WallpaperFps = (FPS_OPTIONS as readonly string[]).includes(fpsParam ?? '')
      ? (fpsParam as WallpaperFps)
      : 'max';
    const quality = params.get('quality') === 'rough' ? 'rough' : 'fine';
    const maxRefresh = Number(params.get('maxfps')) || 0;
    setWallpaperQuality(quality);
    installFrameCap(fps, maxRefresh);
    const state = useStore.getState();
    let throttles: Record<string, number> = {};
    try {
      throttles = JSON.parse(localStorage.getItem('train-sandbox:wallpaper-throttles') || '{}');
    } catch {
      // start from the scene's own throttles
    }
    wallpaperRun.autoTurn = true;
    const hasTrain = state.trains.length > 0;
    const seat = view === 'table' || !hasTrain ? 'table' : view;
    const chosen = hasTrain ? (state.chosen ?? state.trains[0].id) : null;
    useStore.setState({
      mode: 'run',
      seat,
      chosen,
      trains: state.trains.map((train) => {
        const remembered = throttles[train.id];
        return { ...train, throttle: remembered > 0 ? remembered : train.throttle > 0 ? train.throttle : 0.8 };
      }),
      admiring: false,
      drawer: null,
      shown: null,
      selected: null,
      hovered: null,
      carrying: null,
      ghost: null,
      prop: null,
      adding: false,
      placingTrain: false,
      waiting: {},
      toast: null,
    });
    document.documentElement.classList.add('wallpaper');
    if (params.has('debug')) {
      (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim; usePace: typeof usePace } }).__trainSandbox = { useStore, sim, usePace };
    }
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <div className="app wallpaper">
          <InkFilters />
          <Scene />
        </div>
      </StrictMode>,
    );
    }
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
      (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim; usePace: typeof usePace } }).__trainSandbox = { useStore, sim, usePace };
    }
    show(<App />);
    startAiTables();
  }
} else {
  show(<NoPicture />);
}
