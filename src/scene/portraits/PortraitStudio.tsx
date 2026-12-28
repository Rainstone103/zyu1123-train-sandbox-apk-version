import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { Studio } from './studio';

/**
 * Takes the pictures that the train shed and the parts box ask for. It borrows
 * the canvas for each just before the table is drawn, so that the models are
 * loaded only once and nothing of it is seen.
 */
export function PortraitStudio() {
  const invalidate = useThree((s) => s.invalidate);
  const studio = useRef<Studio | null>(null);
  useEffect(() => {
    const open = new Studio(invalidate);
    studio.current = open;
    return () => {
      studio.current = null;
      open.dispose();
    };
  }, [invalidate]);
  useFrame(({ gl }) => {
    if (studio.current?.work(gl)) invalidate();
  }, -1);
  return null;
}
