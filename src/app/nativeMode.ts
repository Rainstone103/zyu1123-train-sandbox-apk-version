/** The native-only switch. It is a file, not a setting, so that the app cannot turn it off by itself. */
interface NativeBridge {
  isNativeOnly?(): boolean;
  enableNativeOnly?(): boolean;
  nativeDataPath?(): string;
}

const bridge = (globalThis as { AndroidBridge?: NativeBridge }).AndroidBridge;

export const nativeOnly = { on: false };

try {
  nativeOnly.on = bridge?.isNativeOnly?.() === true;
} catch {
  nativeOnly.on = false;
}

export function nativeMarkerPath(): string {
  try {
    return bridge?.nativeDataPath?.() ?? '';
  } catch {
    return '';
  }
}

export function enableNativeOnly(): boolean {
  try {
    return bridge?.enableNativeOnly?.() === true;
  } catch {
    return false;
  }
}
