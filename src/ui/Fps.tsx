import { useEffect, useState } from 'react';

/** The current picture rate, kept at the bottom right above everything else. */
export function Fps() {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let task = 0;
    const tick = (now: number): void => {
      frames++;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      task = requestAnimationFrame(tick);
    };
    task = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(task);
  }, []);
  return <div className="fps">{fps} FPS</div>;
}
