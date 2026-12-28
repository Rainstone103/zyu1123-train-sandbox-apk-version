import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useSyncExternalStore } from 'react';
import { expose } from '../app/debug';
import { useStore } from '../app/store';
import { CameraRig, LENS, VIEWS } from './camera/CameraRig';
import { InkPass } from './drawing/InkPass';
import { running } from './fleet/running';
import { TagMover } from './fleet/TagMover';
import { Trains } from './fleet/TrainView';
import { Hearing } from './Hearing';
import { PortraitStudio } from './portraits/PortraitStudio';
import { Crossings } from './scenery/Crossings';
import { Scenery } from './scenery/Scenery';
import { Signals } from './signals/Signals';
import { SymbolMover } from './signals/SymbolMover';
import { PinMover } from './shown/PinMover';
import { Shown } from './shown/Shown';
import { SizeHandles } from './SizeHandles';
import { Light, Table } from './Table';
import { BuildLayer } from './track/BuildLayer';
import { Tracks } from './track/Tracks';

/**
 * Pen lines are finer than the pixels of an ordinary screen and come out
 * jagged on one, so there the drawing is made twice the size and scaled down.
 * That is four times the work: a window of more CSS pixels than this is left
 * as it is, or it would run slowly.
 */
const FINE_LIMIT = 2_600_000;

const onResize = (notify: () => void): (() => void) => {
  window.addEventListener('resize', notify);
  return () => window.removeEventListener('resize', notify);
};
const smallEnough = (): boolean => window.innerWidth * window.innerHeight <= FINE_LIMIT;

/** A frame is drawn only when something has changed. What moves by itself asks for the next one; this asks for one whenever the store changes. */
function Redraw() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => useStore.subscribe(() => invalidate()), [invalidate]);
  return null;
}

export function Scene() {
  const pointerLeft = useStore((s) => s.pointerLeft);
  const fine = useSyncExternalStore(onResize, smallEnough);
  return (
    <Canvas
      className="scene"
      frameloop="demand"
      flat
      shadows="percentage"
      dpr={fine ? 2 : [1, 2]}
      camera={{ ...LENS, far: 60000, position: VIEWS.angled }}
      onCreated={({ get }) => expose({ three: get, running })}
      onPointerLeave={pointerLeft}
    >
      <Light />
      <Table />
      <SizeHandles />
      <Tracks />
      <Scenery />
      <Crossings />
      <Signals />
      <BuildLayer />
      <Shown />
      <Trains />
      <CameraRig />
      <TagMover />
      <SymbolMover />
      <PinMover />
      <Hearing />
      <PortraitStudio />
      <Redraw />
      <InkPass />
    </Canvas>
  );
}
