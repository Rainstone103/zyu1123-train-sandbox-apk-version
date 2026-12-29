import { describe, expect, it } from 'vitest';
import { Pace } from './pace';

interface Computer {
  /** Milliseconds that its graphics card takes for a million pixels, and for any picture whatever its size. */
  each: number;
  any?: number;
  /** How often the screen shows something new, in times a second. */
  hertz?: number;
  /** Whether the card slows down when there is little to do. */
  saves?: boolean;
  /** Whether it can be timed. */
  timed?: boolean;
  /** Whether the next picture is begun while one that is not ready in time still waits for the screen. */
  queues?: boolean;
}

/** Have pictures drawn on a page of so many pixels for some seconds. Gives how many came each second in the last five, and which part of them was late. */
function play(pace: Pace, { each, any = 1, hertz = 60, saves = false, timed = true, queues = false }: Computer, seconds = 60, [width, height] = [1920, 1080]) {
  const tick = 1000 / hertz;
  let speed = 1;
  let now = 0;
  let last = 0;
  let done = 0;
  const gaps: number[] = [];
  pace.fit(width, height, 1);
  while (now < seconds * 1000) {
    let next = now + tick;
    if (pace.due(now, now > 0)) {
      const time = (any + (each * width * height * pace.fineness ** 2) / 1e6) / speed;
      if (timed) pace.took(time);
      if (now > (seconds - 5) * 1000) gaps.push(now - last);
      const busy = time / Math.max(now - last, 1);
      last = now;
      if (saves) speed = busy > 0.8 ? Math.min(speed * 1.2, 1) : busy < 0.6 ? Math.max(speed * 0.95, 0.35) : speed;
      done = Math.max(done, now) + time;
      next = Math.max(next, Math.ceil((queues ? done - tick : done) / tick - 1e-6) * tick);
    }
    now = next;
  }
  const usual = gaps.slice().sort((a, b) => a - b)[gaps.length >> 1];
  return { pictures: Math.round(gaps.length / 5), late: gaps.filter((gap) => gap > 1.5 * usual).length / gaps.length };
}

describe('the pace of drawing', () => {
  it('gets as fine as can be on a fast computer, within a few seconds', () => {
    const pace = new Pace();
    expect(play(pace, { each: 0.8 }, 8)).toEqual({ pictures: 60, late: 0 });
    expect(pace.fineness).toBe(2);
  });

  it('gets coarser where pictures come late, and then they do not any more', () => {
    const pace = new Pace();
    const { pictures, late } = play(pace, { each: 4, any: 3 });
    expect(pace.fineness).toBe(1.25);
    expect(pictures).toBeGreaterThan(57);
    expect(late).toBeLessThan(0.05);
  });

  it('is not content when one picture in ten is late', () => {
    const pace = new Pace();
    expect(play(pace, { each: 5, any: 8, queues: true })).toEqual({ pictures: 60, late: 0 });
    expect(pace.fineness).toBe(0.8);
  });

  it('knows a slower screen from a slower card', () => {
    const pace = new Pace();
    expect(play(pace, { each: 1.6, hertz: 50, saves: true })).toEqual({ pictures: 50, late: 0 });
    expect(pace.fineness).toBe(2);
  });

  it('does not take a card that saves power for a slow one', () => {
    const pace = new Pace();
    expect(play(pace, { each: 1.6, saves: true })).toEqual({ pictures: 60, late: 0 });
    expect(pace.fineness).toBe(2);
  });

  it('draws at every other refresh when nothing else helps, and evenly', () => {
    const pace = new Pace();
    const { pictures, late } = play(pace, { each: 12, any: 12 });
    expect(pace.fineness).toBe(0.6);
    expect(pictures).toBe(30);
    expect(late).toBe(0);
  });

  it('has fewer pictures on a fast screen rather than coarser ones', () => {
    const pace = new Pace();
    expect(play(pace, { each: 1.1, hertz: 144 })).toEqual({ pictures: 72, late: 0 });
    expect(pace.fineness).toBe(2);
    const swift = new Pace();
    expect(play(swift, { each: 0.5, hertz: 144 })).toEqual({ pictures: 144, late: 0 });
  });

  it('does something about it even where a picture takes half a second', () => {
    const pace = new Pace();
    expect(play(pace, { each: 100, any: 5 }, 10).pictures).toBeGreaterThan(9);
    expect(pace.fineness).toBe(0.6);
  });

  it('does not mind when only now and then something moves', () => {
    const pace = new Pace();
    pace.fit(1920, 1080, 1);
    for (let i = 0; i < 100; i++) pace.due(i * 300, false);
    expect(pace.fineness).toBe(1.5);
  });

  it('makes do without a clock in the card', () => {
    const pace = new Pace();
    expect(play(pace, { each: 6, any: 3, timed: false }).late).toBeLessThan(0.05);
    expect(pace.fineness).toBeLessThan(1.25);
  });

  it('starts with what it knows, for a page of any size', () => {
    const pace = new Pace();
    play(pace, { each: 5 });
    const later = new Pace(pace.trust);
    later.fit(1920, 1080, 1);
    expect(later.fineness).toBe(pace.fineness);
    later.fit(800, 500, 1);
    expect(later.fineness).toBe(2);
    later.fit(2560, 1440, 1);
    expect(later.fineness).toBeLessThan(pace.fineness);
    expect(new Pace(Number.NaN).trust).toBe(new Pace().trust);
  });

  it('never works out more than the page is worth, whatever the screen', () => {
    for (const screen of [1, 1.25, 1.5, 1.75, 2]) {
      const pace = new Pace(50);
      pace.fit(1280, 720, screen);
      expect(pace.fineness).toBeLessThanOrEqual(2);
      expect(pace.fineness).toBeGreaterThanOrEqual(screen);
    }
  });
});
