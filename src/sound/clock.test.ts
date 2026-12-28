import { describe, expect, it } from 'vitest';
import { Clock } from './clock';

describe('the clock of the sounds', () => {
  it('goes evenly even if the frames do not', () => {
    const clock = new Clock();
    let [now, seconds] = [5, 0];
    const beats: number[] = [];
    // frames of 11 and 22 ms by turns, and something that beats every tenth of a second of the train's time
    for (let i = 0; i < 400; i++) {
      const dt = i % 2 ? 0.011 : 0.022;
      now += dt;
      clock.step(dt, now);
      for (let k = Math.floor(seconds / 0.1) + 1; k * 0.1 <= seconds + dt; k++) beats.push(clock.at((k * 0.1 - seconds) / dt));
      seconds += dt;
    }
    const gaps = beats.slice(1).map((t, i) => t - beats[i]);
    expect(gaps.length).toBeGreaterThan(50);
    for (const gap of gaps.slice(5)) expect(Math.abs(gap - 0.1)).toBeLessThan(0.002);
  });

  it('never asks for anything that is over already', () => {
    const clock = new Clock();
    let now = 0;
    for (const dt of [0.016, 0.016, 0.05, 0.016, 0.09, 0.016, 0.016]) {
      now += dt;
      clock.step(dt, now);
      for (const when of [0, 0.5, 1]) expect(clock.at(when)).toBeGreaterThanOrEqual(now);
    }
  });

  it('starts afresh when it has been held up', () => {
    const clock = new Clock();
    clock.step(0.016, 1);
    clock.step(0.016, 9); // the page was hidden for eight seconds
    expect(clock.at(1)).toBeGreaterThanOrEqual(9);
    expect(clock.at(1)).toBeLessThan(9.1);
  });
});
