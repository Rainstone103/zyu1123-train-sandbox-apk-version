import { describe, expect, it } from 'vitest';
import { CHUNK_SIZE, checksum, packText, unpackText } from './codec';

const roundTrip = (text: string): void => {
  const packed = packText(text);
  expect(packed.chunks.join('')).toHaveLength(packed.length);
  expect(packed.chunks.every((chunk) => chunk.length <= CHUNK_SIZE)).toBe(true);
  expect(unpackText(packed.chunks, packed)).toBe(text);
};

describe('Toy cloud text chunks', () => {
  it('round-trips a short Chinese text', () => {
    roundTrip('火车沙盘');
  });

  it('round-trips an empty text', () => {
    roundTrip('');
  });

  it('round-trips a layout bigger than one cloud key', () => {
    const text = JSON.stringify({ pieces: Array.from({ length: 4000 }, (_, i) => ({ i, x: i * 1.25, note: '轨道' })) });
    expect(text.length).toBeGreaterThan(100_000);
    const packed = packText(text);
    expect(packed.chunks.length).toBeGreaterThan(1);
    roundTrip(text);
  });

  it('is stable for the same text and changes for different text', () => {
    expect(checksum(packText('town').chunks.join(''))).toBe(checksum(packText('town').chunks.join('')));
    expect(checksum(packText('town').chunks.join(''))).not.toBe(checksum(packText('tram').chunks.join('')));
  });

  it('rejects a missing, reordered or damaged set of chunks', () => {
    const text = JSON.stringify(Array.from({ length: 400 }, (_, i) => ({ i, at: `站台-${i}` })));
    expect(packText(text).chunks.length).toBeGreaterThan(1);
    const packed = packText(text);
    const missing = packed.chunks.slice(1);
    expect(unpackText(missing, packed)).toBeNull();
    expect(unpackText([...packed.chunks].reverse(), packed)).toBeNull();
    expect(unpackText([packed.chunks[0]!.slice(0, -1) + 'A', ...packed.chunks.slice(1)], packed)).toBeNull();
    expect(unpackText(['not base64!'], packed)).toBeNull();
  });
});
