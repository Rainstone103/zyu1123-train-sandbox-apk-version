import type { PointerEvent as ReactPointerEvent } from 'react';
import { useStore } from '../../app/store';

/** The mouse has to go this far, in pixels, and off the card, before it pulls at it and does not only click on it. */
const PULLED = 6;

/**
 * What the mouse does to a card in the box. A click takes what is on it in
 * hand, or puts it back if it is `held`. It can also be pulled out over the
 * table, and lies there where the button is let go.
 */
export function pulling(held: boolean, pick: () => void) {
  const onPointerDown = ({ button, pointerType, clientX, clientY, currentTarget: card }: ReactPointerEvent): void => {
    if (button !== 0 || pointerType !== 'mouse') return;
    let pulled = false;
    const over = new AbortController();
    const { signal } = over;
    const isOnCard = ({ target }: PointerEvent): boolean => card.contains(target as Node);
    window.addEventListener('pointermove', (e) => {
      if (pulled || isOnCard(e) || Math.hypot(e.clientX - clientX, e.clientY - clientY) < PULLED) return;
      pulled = true;
      if (!held) pick();
    }, { signal });
    window.addEventListener('pointerup', (e) => {
      over.abort();
      // on the card it is a click after all, which is still to come, and puts back what is in hand
      if (pulled && !isOnCard(e)) useStore.getState().letGo(e.target instanceof HTMLCanvasElement);
    }, { signal });
    window.addEventListener('pointercancel', () => over.abort(), { signal });
  };
  return { onPointerDown, onClick: pick };
}
