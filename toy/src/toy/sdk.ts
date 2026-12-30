/** Small helpers around the Bilibili Toy SDK. Nothing here throws when the SDK is absent. */

import type { TrainToySdk } from './env';

export function toySdk(): TrainToySdk | undefined {
  return typeof window === 'undefined' ? undefined : window.toy;
}

/** True when this document is being shown by Toy, whether or not a particular SDK method is available. */
export function inToyPage(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.__TOY_META__) return true;
  if (window.__TOY_TEST__ === true) return true;
  return typeof location !== 'undefined' && /^\/toy\//.test(location.pathname);
}

/** True when cloud storage can be expected to answer. A bare local page also gets the SDK, but not the container. */
export function inToyContainer(): boolean {
  if (!inToyPage()) return false;
  const sdk = window.toy;
  return !!sdk && typeof sdk.getCloudStorage === 'function';
}

/** Whether the primary input is a finger. A desktop with a mouse stays on the mouse controls. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (window.__TOY_TEST__ === true) return true;
  try {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) return true;
    return 'ontouchstart' in window && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`${what} timed out`)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** 307044 means the per-player or per-toy quota is busy. Wait, then try once or twice more. */
export async function retryRateLimited<T>(work: () => Promise<T>, tries = 2): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      const e = error as { code?: string | number; type?: string };
      const limited = Number(e?.code) === 307044 && e?.type === 'http_error';
      if (!limited || attempt >= tries) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 900 * 2 ** attempt));
    }
  }
}
