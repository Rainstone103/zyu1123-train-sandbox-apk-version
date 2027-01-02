import { useEffect, useState } from 'react';
import { gauges } from '../app/gauges';

/** The current picture rate, kept at the bottom right above everything else. */
export function Fps() {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let last = gauges.pictures;
    const task = window.setInterval(() => {
      const now = gauges.pictures;
      setFps(Math.round((now - last) * 2));
      last = now;
    }, 500);
    return () => window.clearInterval(task);
  }, []);
  return <div className="fps">{fps} FPS</div>;
}
