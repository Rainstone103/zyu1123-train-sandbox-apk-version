/**
 * Handles for poking at the running app from the browser console, as
 * `window.sandbox`. Development builds only.
 */
export function expose(things: Record<string, unknown>): void {
  if (!import.meta.env.DEV) return;
  const host = window as unknown as { sandbox?: Record<string, unknown> };
  host.sandbox = { ...host.sandbox, ...things };
}
