/**
 * Heybox container fit and forced landscape.
 *
 * Like the billiards mini-program (一杆清台), the page does not depend on the host turning the
 * device: when the host viewport is upright, #root is laid out at the landscape size (width and
 * height swapped) and rotated 90 degrees by CSS. When the host is already landscape (for example
 * a resizable PC window), no rotation is applied.
 *
 * The 1040 px design stage is scaled by CSS to the logical landscape width. Because the whole
 * app is rotated, pointer events and element rectangles are converted back into the unrotated
 * logical coordinate system by the small input shim below, so the existing Three.js/R3F pointer
 * handling keeps working without knowing about the rotation.
 */

import hbSDK from '@heybox/hb-sdk';
import { withTimeout } from './sdk';

const DESIGN_WIDTH = 1040;

interface SafeArea {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const rotationState = { active: false, screenWidth: 0, screenHeight: 0 };

let started = false;
let patched = false;
let last = '';
let insetScale = 1;
let lastArea: SafeArea | undefined;
let lastScreen: SafeArea | undefined;
let lastPhysical: SafeArea | undefined;

/** True when the page is displayed as a landscape surface, whether rotated or natively. */
export function isLandscapeView(): boolean {
  if (rotationState.active) return true;
  const w = window.innerWidth || document.documentElement.clientWidth || 0;
  const h = window.innerHeight || document.documentElement.clientHeight || 0;
  return w > 0 && h > 0 && w >= h;
}

function insideApp(node: EventTarget | null): boolean {
  const mount = document.getElementById('root');
  return !!(mount && node instanceof Node && mount.contains(node));
}

/** Convert pointer positions and element boxes back into the unrotated landscape surface. */
function installRotationInput(): void {
  if (patched || typeof window === 'undefined') return;
  patched = true;
  const mount = () => document.getElementById('root');

  const patchMouse = (proto: object | undefined): void => {
    if (!proto) return;
    const x = Object.getOwnPropertyDescriptor(proto, 'clientX');
    const y = Object.getOwnPropertyDescriptor(proto, 'clientY');
    if (!x?.get || !y?.get) return;
    Object.defineProperty(proto, 'clientX', {
      configurable: true,
      get(this: MouseEvent) {
        const native = x.get!.call(this) as number;
        if (!rotationState.active || !insideApp(this.target)) return native;
        return y.get!.call(this) as number;
      },
    });
    Object.defineProperty(proto, 'clientY', {
      configurable: true,
      get(this: MouseEvent) {
        const native = y.get!.call(this) as number;
        if (!rotationState.active || !insideApp(this.target)) return native;
        return rotationState.screenWidth - (x.get!.call(this) as number);
      },
    });
    const ox = Object.getOwnPropertyDescriptor(proto, 'offsetX');
    const oy = Object.getOwnPropertyDescriptor(proto, 'offsetY');
    if (ox?.get && oy?.get) {
      Object.defineProperty(proto, 'offsetX', {
        configurable: true,
        get(this: MouseEvent) {
          if (!rotationState.active || !insideApp(this.target) || !(this.target instanceof Element)) return ox.get!.call(this);
          const ny = y.get!.call(this) as number;
          const rect = this.target.getBoundingClientRect();
          return ny - rect.left;
        },
      });
      Object.defineProperty(proto, 'offsetY', {
        configurable: true,
        get(this: MouseEvent) {
          if (!rotationState.active || !insideApp(this.target) || !(this.target instanceof Element)) return oy.get!.call(this);
          const nx = x.get!.call(this) as number;
          const rect = this.target.getBoundingClientRect();
          return rotationState.screenWidth - nx - rect.top;
        },
      });
    }
  };
  patchMouse(window.MouseEvent?.prototype);
  patchMouse(window.PointerEvent?.prototype);

  const nativeRect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function patchedRect(this: Element): DOMRect {
    const rect = nativeRect.call(this);
    const root = mount();
    if (!rotationState.active || !root || this === root || !root.contains(this)) return rect;
    // A logical rect (x, y, w, h) maps to screen AABB (W - y - h, x, h, w) after the
    // clockwise quarter turn. Invert that here.
    return new DOMRect(rect.top, rotationState.screenWidth - rect.left - rect.width, rect.height, rect.width);
  };

  const nativeFromPoint = document.elementFromPoint.bind(document);
  document.elementFromPoint = function patchedFromPoint(x: number, y: number): Element | null {
    if (!rotationState.active) return nativeFromPoint(x, y);
    return nativeFromPoint(rotationState.screenWidth - y, x);
  };
}

function writeSafeArea(area: SafeArea | undefined): void {
  if (!area) return;
  const px = (value: unknown): number => Math.ceil(Math.max(0, Number(value) || 0) * insetScale);
  const values = [px(area.top), px(area.right), px(area.bottom), px(area.left)];
  const key = values.join(',');
  if (key === last) return;
  last = key;
  const root = document.documentElement;
  root.style.setProperty('--toy-safe-top', `${values[0]}px`);
  root.style.setProperty('--toy-safe-right', `${values[1]}px`);
  root.style.setProperty('--toy-safe-bottom', `${values[2]}px`);
  root.style.setProperty('--toy-safe-left', `${values[3]}px`);
  if (values[0]! > 0) root.dataset.toyInsetTop = '1';
  else delete root.dataset.toyInsetTop;
  if (values[2]! > 0) root.dataset.toyInsetBottom = '1';
  else delete root.dataset.toyInsetBottom;
}

/** Safe area as seen on the physical screen (top/left/right/bottom of the portrait host). */
export function applySafeArea(area: SafeArea | undefined): void {
  lastPhysical = area;
  rewriteSafeAreaForRotation();
}

function rewriteSafeAreaForRotation(): void {
  if (!lastPhysical) return;
  if (!rotationState.active) {
    lastArea = lastPhysical;
  } else {
    // Physical top becomes logical left, physical right becomes logical top, and so on.
    lastArea = {
      top: lastPhysical.right,
      right: lastPhysical.bottom,
      bottom: lastPhysical.left,
      left: lastPhysical.top,
    };
  }
  writeSafeArea(lastArea);
}

/** Make the design stage cover the real viewport without cropping or changing its internal layout. */
export function refreshHeyboxStage(): void {
  const root = document.documentElement;
  const mount = document.getElementById('root');
  const screenW = Math.max(1, window.innerWidth || root.clientWidth || 390);
  const screenH = Math.max(1, window.innerHeight || root.clientHeight || 844);
  const rotate = screenH > screenW;
  const logicalW = rotate ? screenH : screenW;
  const logicalH = rotate ? screenW : screenH;

  rotationState.active = rotate;
  rotationState.screenWidth = screenW;
  rotationState.screenHeight = screenH;

  const width = Math.max(DESIGN_WIDTH, logicalW);
  const scale = logicalW / width;
  insetScale = 1 / scale;

  root.style.setProperty('--toy-stage-w', `${width}px`);
  root.style.setProperty('--toy-stage-h', `${logicalH * insetScale}px`);
  root.style.setProperty('--toy-stage-scale', `${scale}`);
  root.dataset.toyPage = '1';
  root.dataset.toyStage = scale < 0.9995 ? 'fit' : 'native';
  if (rotate) root.dataset.toyRotated = '1';
  else delete root.dataset.toyRotated;

  if (mount) {
    if (rotate) {
      mount.style.left = '50%';
      mount.style.top = '50%';
      mount.style.width = `${logicalW}px`;
      mount.style.height = `${logicalH}px`;
      mount.style.transform = 'translate(-50%, -50%) rotate(90deg)';
    } else {
      mount.style.left = '0';
      mount.style.top = '0';
      mount.style.width = `${logicalW}px`;
      mount.style.height = `${logicalH}px`;
      mount.style.transform = 'none';
    }
  }
  rewriteSafeAreaForRotation();
}

async function readWindowInfo(): Promise<void> {
  try {
    const info = await withTimeout(hbSDK.viewport.getWindowInfo(), 5000, 'getWindowInfo');
    const sa = info?.safeArea;
    if (!info || !sa) return;
    const width = Number(info.windowWidth) || window.innerWidth || 0;
    const height = Number(info.windowHeight) || window.innerHeight || 0;
    lastScreen = {
      top: Math.max(Number(info.statusBarHeight) || 0, Number(sa.top) || 0),
      left: Math.max(0, Number(sa.left) || 0),
      right: Math.max(0, width - (Number(sa.right) || width)),
      bottom: Math.max(0, height - (Number(sa.bottom) || height)),
    };
    // If the host already reported a landscape window while the CSS surface is rotated, use the
    // physical screen as the orientation source. Normally the host window stays portrait.
    applySafeArea(lastScreen);
  } catch {
    // Browser preview and hosts without the measurement API keep the CSS defaults.
  }
}

/** Call once before rendering the app. */
export function startHeyboxContainer(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  installRotationInput();
  const html = document.documentElement;
  refreshHeyboxStage();

  void readWindowInfo();
  // Dark glyphs on the light paper background; ignored when the host has no such API.
  try {
    void hbSDK.viewport.setNavigationBarStyle({ foregroundStyle: 'dark' }).catch(() => {});
  } catch {
    // optional
  }

  let timer: number | undefined;
  const refit = (): void => {
    refreshHeyboxStage();
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void readWindowInfo(), 250);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => {
    refreshHeyboxStage();
    window.setTimeout(() => void readWindowInfo(), 350);
  });
  try {
    window.visualViewport?.addEventListener('resize', refit);
  } catch {
    // visualViewport is optional.
  }
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => refreshHeyboxStage());
    observer.observe(html);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      refreshHeyboxStage();
      void readWindowInfo();
    }
  });
}
