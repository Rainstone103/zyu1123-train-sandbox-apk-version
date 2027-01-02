import { describe, expect, it } from 'vitest';
import { tableFrom } from '../app/store/saved';
import { AI_LAYOUTS } from './aiLayouts';

describe('the AI layouts that come with the app', () => {
  it('all read, and each one can be put on the table', () => {
    expect(AI_LAYOUTS).toHaveLength(8);
    for (const one of AI_LAYOUTS) {
      expect(one.data.pieces.length, one.name).toBeGreaterThan(0);
      const table = tableFrom(one.data, true);
      expect(table.layout.pieces.length, one.name).toBe(one.data.pieces.length);
      // Two trains can share a switch in an AI layout and cannot both be put down;
      // the table keeps the one that fits.
      expect(table.trains.length, one.name).toBeGreaterThan(0);
    }
  });
});
