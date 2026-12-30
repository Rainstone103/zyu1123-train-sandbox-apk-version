import { describe, expect, it } from 'vitest';
(globalThis as { AndroidBridge?: unknown }).AndroidBridge = {};
const { ladder } = await import('./quality');
describe('Android fine quality', () => {
  it('keeps the screen resolution and leaves fewer pictures to make up for it', () => {
    const steps = ladder('fine', { width: 1040, height: 468, screen: 2.32 });
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ grade: 'fine', rate: 60 });
    expect(steps[0].fineness).toBeGreaterThanOrEqual(2.32);
  });
});
