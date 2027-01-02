import { useEffect, useState } from 'react';
import { gauges } from '../app/gauges';
import { usePace } from '../scene/drawing/pacing';

/** The current picture rate, kept at the bottom corner above everything else. */
export function Fps() {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let last = gauges.pictures;
    const task = window.setInterval(() => {
      const now = gauges.pictures;
      const measured = (now - last) * 2;
      // While nothing is being redrawn there are no logic pictures; show the logic rate the renderer is set to.
      setFps(measured > 0 ? Math.round(measured) : Math.round(1000 / usePace.getState().pace.interval));
      last = now;
    }, 500);
    return () => window.clearInterval(task);
  }, []);
  return <div className="fps">{fps} FPS</div>;
}
