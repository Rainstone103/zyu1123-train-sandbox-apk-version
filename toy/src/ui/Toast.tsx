import { useEffect } from 'react';
import { useStore } from '../app/store';

/** Milliseconds that a message stays, and as many for every letter of a long one: whoever is to do something about it has to have read it. */
const LEAST = 2800;
const PER_LETTER = 150;

/** A short message that goes away by itself. */
export function Toast() {
  const toast = useStore((s) => s.toast);
  const dismissToast = useStore((s) => s.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => dismissToast(toast.id), Math.max(LEAST, PER_LETTER * toast.text.length));
    return () => window.clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;
  return (
    <div key={toast.id} className="toast" role="status">
      {toast.text}
    </div>
  );
}
