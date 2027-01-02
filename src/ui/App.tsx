import { useEffect, useState } from 'react';
import { logState } from '../app/log';
import { useStore } from '../app/store';
import { notePlayed, PLAYED_AFTER } from '../app/firstRun';
import { nativeOnly } from '../app/nativeMode';
import { useTaste } from '../app/taste';
import { Scene } from '../scene/Scene';
import { Admiring } from './Admiring';
import { Controller } from './Controller';
import { HintBar } from './HintBar';
import { InkFilters } from './InkFilters';
import { DropFiles } from './layouts/DropFiles';
import { Layouts } from './layouts/Layouts';
import { Ledger } from './ledger/Ledger';
import { Pins } from './ledger/Pins';
import { Monitor } from './monitor/Monitor';
import { OwnModels } from './own/OwnModels';
import { PartsBox } from './parts/PartsBox';
import { TrainShed } from './shed/TrainShed';
import { SignalSymbols } from './SignalSymbols';
import { TitleScreen } from './TitleScreen';
import { Measures, TableSize } from './TableSize';
import { Toast } from './Toast';
import { Fps } from './Fps';
import { DispatcherWindow } from './DispatcherPanel';
import { TopBar } from './TopBar';
import { TouchKeys } from './TouchKeys';
import { TrainNumbers } from './TrainNumbers';
import { useKeyboard } from './useKeyboard';

const androidShell = typeof (globalThis as { AndroidBridge?: unknown }).AndroidBridge !== 'undefined';

/** Everything that lies over the table and round it. */
function Panels() {
  const building = useStore((s) => s.mode === 'build');
  const drawer = useStore((s) => s.drawer);
  return (
    <>
      <SignalSymbols />
      <TrainNumbers />
      {(drawer === 'list' || drawer === 'check') && <Pins />}
      {drawer === 'size' && <Measures />}
      <TopBar />
      <TouchKeys />
      {building && !drawer && <PartsBox />}
      <div className="desk">
        <Controller />
        {(!drawer || drawer === 'size') && !androidShell && <HintBar />}
      </div>
      {drawer === 'shed' && <TrainShed />}
      {drawer === 'own' && <OwnModels />}
      {(drawer === 'mine' || drawer === 'ai' || drawer === 'samples') && <Layouts />}
      {(drawer === 'list' || drawer === 'check') && <Ledger />}
      {drawer === 'size' && <TableSize />}
      <Toast />
    </>
  );
}

export function App() {
  const building = useStore((s) => s.mode === 'build');
  const mode = useStore((s) => s.mode);
  const drawer = useStore((s) => s.drawer);
  const admiring = useStore((s) => s.admiring);
  // the mouse is over something in the scene that a click would act on
  const pointing = useStore((s) => s.hovered !== null);
  const [title, setTitle] = useState(!nativeOnly.on);
  const flushTopbar = useTaste((s) => s.flushTopbar);
  useKeyboard();
  useEffect(() => {
    logState('INFO', title ? '标题页' : '沙盘');
  }, [title]);
  useEffect(() => {
    if (!title) logState('INFO', mode === 'run' ? '运转模式' : '搭建模式');
  }, [title, mode]);
  useEffect(() => {
    if (title || nativeOnly.on) return;
    const timer = window.setTimeout(notePlayed, PLAYED_AFTER);
    return () => window.clearTimeout(timer);
  }, [title]);
  return (
    <div className="app" data-pointing={pointing || undefined} data-building={building || undefined} data-drawer={drawer ?? undefined} data-flush-topbar={flushTopbar || undefined}>
      <InkFilters />
      {title ? (
        <TitleScreen onEnter={() => setTitle(false)} />
      ) : (
        <>
          <Scene />
          {admiring ? <Admiring /> : <Panels />}
          <Monitor />
        </>
      )}
      <DropFiles />
      <Fps />
      <DispatcherWindow />
    </div>
  );
}
