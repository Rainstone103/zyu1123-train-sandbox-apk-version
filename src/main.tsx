import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'cn-fontsource-yozai-regular/font.css';
import { expose } from './app/debug';
import { sim } from './app/fleet';
import { useStore } from './app/store';
import { startAutosave } from './app/store/autosave';
import { startTitleDemo } from './app/title';
import { startSound } from './sound';
import { App } from './ui/App';
import { NoPicture } from './ui/NoPicture';
import './ui/styles/index.css';

const show = (what: ReactNode): void => createRoot(document.getElementById('root')!).render(<StrictMode>{what}</StrictMode>);

// three.js needs a graphics card, or something that does its work
if (document.createElement('canvas').getContext('webgl2')) {
  startAutosave();
  void useStore.getState().lookAgain();
  startSound();
  // The title page is the first thing seen, and its sample is ready before the first frame.
  startTitleDemo();
  expose({ useStore, sim });
  // The Android shell hands files that were opened or shared with the app over to the page.
  (globalThis as { __androidImport?: (files: { name: string; text: string }[]) => void }).__androidImport = (files) =>
    useStore.getState().bringIn(files);
  // Handles for poking at the running app from a debugger, when the page is opened with ?debug.
  if (new URLSearchParams(location.search).has('debug')) {
    (globalThis as { __trainSandbox?: { useStore: typeof useStore; sim: typeof sim } }).__trainSandbox = { useStore, sim };
  }
  show(<App />);
} else {
  show(<NoPicture />);
}
