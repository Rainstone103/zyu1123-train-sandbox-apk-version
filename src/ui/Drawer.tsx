import type { ReactNode } from 'react';
import { useStore } from '../app/store';

/** Closes whatever is open over the table, as Esc does. */
export function CloseButton() {
  const cancel = useStore((s) => s.cancel);
  return (
    <button className="btn close" onClick={cancel} aria-label="关上" title="关上（Esc）">
      <svg viewBox="0 0 16 16" aria-hidden>
        <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
      </svg>
    </button>
  );
}

/** A panel laid over the table to choose something from. */
export function Drawer({ name, title, about, children }: { name: string; title: string; about: string; children: ReactNode }) {
  return (
    <section className={`panel drawer ${name}`} aria-label={title}>
      <header className="drawer-head">
        <h2>{title}</h2>
        <p className="sub">{about}</p>
        <CloseButton />
      </header>
      <div className="drawer-body">{children}</div>
    </section>
  );
}
