import { describe, expect, it } from 'vitest';
import { tableFrom } from '../app/store/saved';
import { AI_LAYOUTS } from './aiLayouts';

describe('the AI layouts that come with the app', () => {
  it('all read, and each one can be put on the table', () => {
    expect(AI_LAYOUTS).toHaveLength(5);
    for (const one of AI_LAYOUTS) {
      expect(one.data.pieces.length, one.name).toBeGreaterThan(0);
      const table = tableFrom(one.data, true);
      expect(table.layout.pieces.length, one.name).toBe(one.data.pieces.length);
      expect(table.trains.length, one.name).toBe(one.data.trains.length);
    }
  });
});
