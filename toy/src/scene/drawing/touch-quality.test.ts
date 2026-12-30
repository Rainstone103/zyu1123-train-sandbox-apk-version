import { afterAll, describe, expect, it } from 'vitest';
const holder = globalThis as unknown as { window?: unknown };
const previousWindow = holder.window;
holder.window = { __TOY_TEST__: true };
const { ladder } = await import('./quality');
afterAll(() => {
  if (previousWindow === undefined) delete holder.window;
  else holder.window = previousWindow;
});
describe('touch fine quality', () => {
  it('keeps the screen resolution and leaves fewer pictures to make up for it', () => {
    const steps = ladder('fine', { width: 1040, height: 468, screen: 2.32 });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ grade: 'fine', rate: 60 });
    expect(steps[0].fineness).toBeGreaterThanOrEqual(2.32);
  });
});
