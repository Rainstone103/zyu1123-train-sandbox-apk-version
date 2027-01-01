import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useStore } from './store';
import { drive, pass } from './testing';
import { wallpaperRun } from './wallpaperRun';

const s = () => useStore.getState();

beforeEach(() => {
  wallpaperRun.autoTurn = true;
  s().loadSample('branch');
  s().removeTrain(1);
  drive(2, 1, -1); // the train backs up against the buffers
});

afterEach(() => {
  wallpaperRun.autoTurn = false;
});

describe('a wallpaper train at the end of the line', () => {
  it('turns around instead of stopping for good', () => {
    pass(20);
    expect(s().trains.find(({ id }) => id === 2)!.throttle).toBe(1);
    expect(s().toast?.text ?? '').not.toMatch('前面没有轨道了');
  });
});
