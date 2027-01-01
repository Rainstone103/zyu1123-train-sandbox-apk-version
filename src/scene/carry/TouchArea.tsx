import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { tableSeen, useStore } from '../../app/store';
import { namesWithin } from '../../core/moving';
import { groundOf } from '../../core/terrain/ground';
import { forcedPan } from '../camera/forcedPan';
import { CLICK_SLOP } from '../crowds';
import { presses } from '../presses';
import { usePage } from './LiftLayer';

const seen = new THREE.Vector3();

/**
 * In the layout view one finger draws a frame for selecting. A tap still selects one piece; only a
 * drag turns the select tool into the area tool. Three fingers are left for the camera to pan.
 */
export function TouchArea() {
  const page = usePage();
  const get = useThree((s) => s.get);

  useEffect(() => {
    const frame = page.appendChild(Object.assign(document.createElement('div'), { className: 'marquee', hidden: true }));
    let down: { id: number; x: number; y: number } | null = null;
    let drawing = false;

    const draw = (toX: number, toY: number): void => {
      const [left, right, top, bottom] = [Math.min(down!.x, toX), Math.max(down!.x, toX), Math.min(down!.y, toY), Math.max(down!.y, toY)];
      Object.assign(frame.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
      frame.hidden = false;
      const { camera, size } = get();
      const { layout } = tableSeen(useStore.getState());
      const ground = groundOf(layout);
      const isIn = (a: number, b: number, z: number): boolean => {
        seen.set(a, z, -b).project(camera);
        const [u, v] = [((seen.x + 1) / 2) * size.width, ((1 - seen.y) / 2) * size.height];
        return Math.abs(seen.z) < 1 && u >= left && u <= right && v >= top && v <= bottom;
      };
      useStore.getState().pickOut(namesWithin(layout, (item) => ground.standing(item), isIn));
    };

    const start = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0 || event.target !== page || forcedPan.active) return;
      const s = useStore.getState();
      if (s.mode !== 'build' || s.seat !== 'table' || s.tool.type !== 'select' || s.admiring) return;
      down = { id: event.pointerId, x: event.clientX - page.getBoundingClientRect().left, y: event.clientY - page.getBoundingClientRect().top };
      drawing = false;
    };
    const move = (event: PointerEvent): void => {
      if (!down || event.pointerId !== down.id) return;
      if (forcedPan.active) {
        done();
        return;
      }
      const { left, top } = page.getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;
      if (!drawing) {
        if (Math.hypot(x - down.x, y - down.y) <= CLICK_SLOP) return;
        drawing = true;
        useStore.getState().takeArea();
        presses.spend();
      }
      draw(x, y);
      event.preventDefault();
    };
    const done = (): void => {
      down = null;
      drawing = false;
      frame.hidden = true;
    };
    page.addEventListener('pointerdown', start, true);
    window.addEventListener('pointermove', move, { capture: true, passive: false });
    window.addEventListener('pointerup', done, true);
    window.addEventListener('pointercancel', done, true);
    window.addEventListener('blur', done);
    return () => {
      page.removeEventListener('pointerdown', start, true);
      window.removeEventListener('pointermove', move, { capture: true });
      window.removeEventListener('pointerup', done, true);
      window.removeEventListener('pointercancel', done, true);
      window.removeEventListener('blur', done);
      frame.remove();
    };
  }, [get, page]);

  return null;
}
