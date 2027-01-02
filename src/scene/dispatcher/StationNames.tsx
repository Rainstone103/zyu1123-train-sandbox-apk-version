import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { Vector3 } from 'three';
import { useDispatcher } from '../../app/dispatcher';
import { stationsOf } from '../../app/dispatchPlatforms';
import { useStore } from '../../app/store';
import { useTaste } from '../../app/taste';
import { getSceneryDef } from '../../core/scenery';

/** Double-clicking (or double-tapping) a platform in run mode shows the dispatcher station name. */
export function StationNames() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const canvas = gl.domElement;
    let label: HTMLDivElement | null = null;
    let timer = 0;
    let lastTap = 0;
    let lastX = 0;
    let lastY = 0;

    const show = (clientX: number, clientY: number): void => {
      const state = useStore.getState();
      if (!useTaste.getState().dispatcher || state.mode !== 'run') return;
      const rect = canvas.getBoundingClientRect();
      const stations = stationsOf(state.layout.scenery);
      const items = new Map(state.layout.scenery.map((item) => [item.id, item]));
      const names = useDispatcher.getState().names;
      let best = Infinity;
      let text = '';
      let atX = clientX;
      let atY = clientY;
      const buildings = state.layout.scenery.filter((item) => /station/.test(item.kind));
      stations.forEach((station, index) => {
        const ids = [...station.parts];
        for (const building of buildings) {
          if (Math.hypot(building.pose.x - station.x, building.pose.y - station.y) < 260) ids.push(building.id);
        }
        for (const id of new Set(ids)) {
          const item = items.get(id);
          if (!item) continue;
          const height = (() => {
            try {
              return getSceneryDef(item.kind).height;
            } catch {
              return 20;
            }
          })();
          const point = new Vector3(item.pose.x, item.pose.z + height / 2, -item.pose.y).project(camera);
          if (point.z > 1) continue;
          const x = rect.left + (point.x + 1) / 2 * rect.width;
          const y = rect.top + (-point.y + 1) / 2 * rect.height;
          const distance = Math.hypot(x - clientX, y - clientY);
          if (distance >= best) continue;
          best = distance;
          const one = names[station.id];
          text = one?.station || `车站 ${index + 1}`;
          if (one?.code) text += ` · ${one.code}`;
          atX = x;
          atY = y;
        }
      });
      if (best > 90) return;
      if (!label) {
        label = document.createElement('div');
        label.className = 'station-label';
        document.body.appendChild(label);
      }
      label.textContent = text;
      label.style.left = `${atX}px`;
      label.style.top = `${atY - 12}px`;
      label.classList.add('on');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        label?.remove();
        label = null;
      }, 3200);
    };

    const click = (e: MouseEvent): void => show(e.clientX, e.clientY);
    const up = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      const now = performance.now();
      if (now - lastTap < 380 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 35) show(e.clientX, e.clientY);
      lastTap = now;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    canvas.addEventListener('dblclick', click);
    canvas.addEventListener('pointerup', up);
    return () => {
      canvas.removeEventListener('dblclick', click);
      canvas.removeEventListener('pointerup', up);
      window.clearTimeout(timer);
      label?.remove();
    };
  }, [camera, gl]);

  return null;
}
