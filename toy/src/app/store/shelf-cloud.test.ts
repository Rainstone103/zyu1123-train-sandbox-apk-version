import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { SaveData } from '../../core/save';
import { SHELF_PREFIX, putOnShelf } from './shelf';

const holder = globalThis as unknown as { window?: unknown; localStorage?: unknown };
const previousWindow = holder.window;
const previousStorage = holder.localStorage;

class MemoryStorage {
  private readonly data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
}

const layout = (id: string) => ({
  id,
  name: '缓存溢出的布局',
  time: Date.now(),
  data: { pieces: [], scenery: [], trains: [] } as unknown as SaveData,
});

const cloudWindow = () => ({
  __TOY_TEST__: true,
  dispatchEvent: () => true,
  toy: {
    getCloudStorage: async () => ({}),
    setCloudStorage: async () => ({}),
  },
});

beforeEach(() => {
  holder.localStorage = new MemoryStorage();
  holder.window = cloudWindow();
});

afterAll(() => {
  if (previousWindow === undefined) delete holder.window;
  else holder.window = previousWindow;
  if (previousStorage === undefined) delete holder.localStorage;
  else holder.localStorage = previousStorage;
});

describe('Toy layout cache', () => {
  it('keeps a layout in the cloud when the local cache has no room', () => {
    const storage = holder.localStorage as Storage;
    storage.setItem(SHELF_PREFIX + 'big', 'x'.repeat(4_000_001));
    expect(putOnShelf(layout('k-overflow'))).toBe(true);
    expect(storage.getItem(SHELF_PREFIX + 'k-overflow')).toBeNull();
  });

  it('still refuses a full cache when there is no Toy cloud to hold it', () => {
    const storage = holder.localStorage as Storage;
    storage.setItem(SHELF_PREFIX + 'big', 'x'.repeat(4_000_001));
    holder.window = { __TOY_TEST__: true };
    expect(putOnShelf(layout('k-no-cloud'))).toBe(false);
    expect(storage.getItem(SHELF_PREFIX + 'k-no-cloud')).toBeNull();
  });

  it('writes to the local cache when there is room', () => {
    const storage = holder.localStorage as Storage;
    expect(putOnShelf(layout('k-local'))).toBe(true);
    expect(storage.getItem(SHELF_PREFIX + 'k-local')).not.toBeNull();
  });
});
