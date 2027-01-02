/** The APK's file log: a state change is written at once, then repeated at these ages while it stays the same. */
export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

const AGES = [10_000, 30_000, 60_000, 120_000, 300_000, 600_000];
const REPEAT = 300_000;

interface Current {
  level: LogLevel;
  state: string;
  start: number;
  timer: number;
  age: number;
}

let current: Current | null = null;

type Bridge = { logState?: (level: string, state: string, durationMs: number) => void };
const host = globalThis as { AndroidBridge?: Bridge; __sandboxLog?: typeof logState };

const report = (level: LogLevel, state: string, durationMs: number): void => {
  const bridge = host.AndroidBridge;
  if (bridge?.logState) {
    try {
      bridge.logState(level, state, Math.max(0, durationMs));
    } catch {
      // A logging failure must never stop the table.
    }
    return;
  }
  // In the browser there is no file to write to; the console is the only listener.
  if (typeof console !== 'undefined') console.info(`[${level}] ${state} (${(durationMs / 1000).toFixed(3)}s)`);
};

/** Tell the log what state the app is in now. Repeating the same state does not restart its clock. */
export function logState(level: LogLevel, state: string): void {
  const clean = state.replace(/[\r\n]+/g, ' ').trim();
  if (!clean) return;
  if (current?.state === clean) {
    current.level = level;
    return;
  }
  if (current) window.clearTimeout(current.timer);
  current = {
    level,
    state: clean,
    start: performance.now(),
    timer: 0,
    age: AGES[0],
  };
  report(level, clean, 0);
  const arm = (): void => {
    const one = current;
    if (!one) return;
    const elapsed = performance.now() - one.start;
    one.timer = window.setTimeout(() => {
      if (current !== one) return;
      const seconds = (performance.now() - one.start) / 1000;
      report(one.level, one.state, seconds * 1000);
      one.age = one.age < AGES[AGES.length - 1] ? AGES[AGES.indexOf(one.age) + 1] : one.age + REPEAT;
      arm();
    }, Math.max(0, one.age - elapsed));
  };
  arm();
}

host.__sandboxLog = logState;
