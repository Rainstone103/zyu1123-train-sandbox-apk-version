import { beforeEach, describe, expect, it, vi } from 'vitest';
import { serializeFile, serializeSave } from '../core/save';
import { sim } from './fleet';
import { useStore } from './store';
import { type Kept, freshName } from './store/kept';
import { ORIGIN_KEY, STORAGE_KEY, opening, saveOf, writeOrigin } from './store/saved';
import { readShelf } from './store/shelf';

const s = () => useStore.getState();
const said = () => s().toast?.text ?? '';
const names = (spare = false) => s().kept.filter((k) => !!k.spare === spare).map((k) => k.name);
/** The layouts as they would be found the next time. */
const onShelf = () => readShelf().kept;

/** What a browser gives a page to keep things in, as large as it is said to be. */
class Shelf {
  items = new Map<string, string>();
  room = Infinity;
  get length(): number {
    return this.items.size;
  }
  key(i: number): string | null {
    return [...this.items.keys()][i] ?? null;
  }
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (value.length > this.room) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

let shelf: Shelf;
/** Every layout is put away a minute after the one before it. */
let clock = Date.UTC(2026, 11, 27, 3, 0);

beforeEach(() => {
  shelf = new Shelf();
  vi.stubGlobal('localStorage', shelf);
  vi.spyOn(Date, 'now').mockImplementation(() => (clock += 60_000));
  useStore.setState({ kept: [], naming: null });
  s().loadSample('town');
  useStore.setState({ kept: [], past: [], future: [], toast: null });
  shelf.items.clear();
});

/** Take away the last piece of scenery, which is a change that nobody has put away yet. */
function change(): void {
  s().setMode('build');
  s().clickScenery(s().layout.scenery.at(-1)!.id);
  s().deleteSelected();
}

describe('putting the table away', () => {
  it('and getting it out again, with its trains and its points', () => {
    change();
    s().toggleSwitch('s1');
    const before = { layout: s().layout, switches: s().switches, trains: s().trains, at: [...sim.values()].map(({ at }) => at) };
    s().keep();
    expect(names()).toEqual(['小镇环线']);
    expect(s()).toMatchObject({ drawer: 'mine', naming: s().kept[0].id });
    s().renameKept(s().kept[0].id, '江边的小镇');
    expect(names()).toEqual(['江边的小镇']);
    expect(s().naming).toBeNull();

    s().loadSample('eight');
    expect(names(true)).toEqual([]);
    s().openKept(s().kept[0].id);
    expect({ layout: s().layout, switches: s().switches, trains: s().trains, at: [...sim.values()].map(({ at }) => at) }).toEqual(before);
    expect(s()).toMatchObject({ drawer: null, origin: { id: s().kept[0].id } });
    expect(said()).toContain('江边的小镇');
    s().undo();
    expect(s().layout.pieces).toHaveLength(21);
    expect(s().origin?.id).toBe('eight');
  });

  it('writes over the one that it was put up from, unless another one is wanted', () => {
    s().keep();
    const [first] = s().kept;
    change();
    s().keep();
    expect(s().kept).toHaveLength(1);
    expect(s().kept[0]).toMatchObject({ id: first.id, name: first.name });
    expect(s().kept[0].data.scenery).toHaveLength(first.data.scenery.length - 1);
    s().keep(true);
    expect(names()).toEqual(['小镇环线 2', '小镇环线']);
    // from now on it is the new one
    expect(s().origin?.id).toBe(s().kept[0].id);
  });

  it('does nothing with an empty table, and says so when there is no room', () => {
    s().clearTable();
    s().keep();
    expect(s().kept).toEqual([]);
    expect(said()).toContain('空的');
    s().undo();
    shelf.room = 100;
    s().keep();
    expect(s().kept).toEqual([]);
    expect(said()).toContain('存满了');
    expect(s().origin?.id).toBe('town');
  });

  it('leaves room for the table itself', () => {
    shelf.items.set('train-sandbox:layout:big', 'x'.repeat(3_990_000));
    s().keep();
    expect(s().kept).toEqual([]);
    expect(said()).toContain('存满了');
  });

  it('is still there the next time', () => {
    s().keep();
    s().renameKept(s().kept[0].id, '老家');
    change();
    s().loadSample('pass');
    expect(onShelf()).toEqual(s().kept);
    expect(onShelf().map(({ name, spare }) => [name, !!spare])).toEqual([['老家', false], [expect.stringMatching(/^12月27日/), true]]);
    s().discard(s().kept[0].id);
    expect(onShelf()).toEqual(s().kept);
    expect(s().kept).toHaveLength(1);
  });

  it('knows after a restart what the table was put up from, and whether it has been changed', () => {
    const again = () => {
      shelf.setItem(STORAGE_KEY, serializeSave(saveOf(s())));
      shelf.setItem(ORIGIN_KEY, writeOrigin(s()));
      return opening();
    };
    s().keep();
    const { id } = s().kept[0];
    let back = again();
    expect(back.origin).toEqual({ id, layout: back.layout });
    expect(back.origin?.layout).toBe(back.layout);
    expect(back.toast).toBeNull();
    change();
    back = again();
    expect(back.origin).toEqual({ id, layout: null });
    // the table is there without anything known about it, too
    for (const lost of ['null', '{"id":', '7']) {
      shelf.setItem(ORIGIN_KEY, lost);
      const { origin, layout } = opening();
      expect(origin).toBeNull();
      expect(layout).toEqual(s().layout);
    }
  });

  it('puts aside a table that this version cannot read, and says so', () => {
    const later = { version: 99, pieces: [], something: 'else' };
    for (const [left, about] of [[JSON.stringify(later), '更新的版本'], ['{"version":5,"pie', '损坏了']]) {
      shelf.items.clear();
      shelf.setItem(STORAGE_KEY, left);
      const { origin, mode, toast } = opening();
      expect({ origin: origin?.id, mode }).toEqual({ origin: 'start', mode: 'run' });
      expect(toast?.text).toContain(about);
      // it is out of the way of the next table, and counted with the layouts though it cannot be shown
      expect(shelf.getItem(STORAGE_KEY)).toBeNull();
      expect(readShelf()).toEqual({ kept: [], sealed: 1 });
      expect(opening().toast).toBeNull();
      const [text] = shelf.items.values();
      if (about === '损坏了') expect(text).toBe(left);
      // the version that can read it finds a name and a time on it
      else expect(JSON.parse(text)).toEqual({ ...later, name: '上次的桌面', time: expect.any(Number) });
    }
  });
});

describe('a table that nobody has put away', () => {
  it('is kept when another one is put up, or when it is cleared', () => {
    change();
    const { layout } = s();
    s().loadSample('eight');
    expect(names(true)).toHaveLength(1);
    expect(said()).toContain('替你留在');
    expect(s().kept[0].data.scenery).toEqual(layout.scenery);
    s().undo();
    expect(s().layout).toBe(layout);
    // it is there already
    s().clearTable();
    expect(names(true)).toHaveLength(1);
    expect(said()).not.toContain('替你留在');
    s().undo();
    // the same one, changed once more
    change();
    s().clearTable();
    expect(names(true)).toHaveLength(1);
    expect(s().kept[0].data.scenery).toHaveLength(layout.scenery.length - 1);
  });

  it('is not kept if it is as it was in the samples, or empty', () => {
    s().loadSample('eight');
    s().loadSample('pass');
    s().clearTable();
    s().loadSample('town');
    expect(s().kept).toEqual([]);
  });

  it('is still as it was then if it is changed and put up once more', () => {
    change();
    s().loadSample('eight');
    const [first] = s().kept;
    s().openKept(first.id);
    change();
    const { layout } = s();
    s().openKept(first.id);
    // the table as it was, and on the shelf both that and what has just been left
    expect(s().layout.scenery).toEqual(first.data.scenery);
    expect(names(true)).toHaveLength(2);
    expect(onShelf().find(({ id }) => id === first.id)?.data.scenery).toEqual(first.data.scenery);
    expect(onShelf().find(({ id }) => id !== first.id)?.data.scenery).toEqual(layout.scenery);
  });

  it('is not said to be kept if there was no room for it', () => {
    change();
    const { layout } = s();
    shelf.room = 100;
    s().loadSample('eight');
    expect(s().kept).toEqual([]);
    expect(said()).toContain('没能留下');
    expect(s().toast?.fine).toBeUndefined();
    s().undo();
    expect(s().layout).toBe(layout);
    s().clearTable();
    expect(said()).toContain('没能留下');
  });

  it('takes the room of the oldest one if there is no other', () => {
    s().loadSample('eight');
    for (const id of ['town', 'eight', 'town']) {
      change();
      s().loadSample(id);
    }
    // it is the larger of the two that is the oldest
    const [, , oldest] = s().kept;
    const used = [...shelf.items.values()].reduce((sum, text) => sum + text.length, 0);
    const full = 'x'.repeat(3_999_000 - used);
    shelf.items.set('train-sandbox:layout:big', full);
    change();
    s().loadSample('eight');
    expect(said()).toContain('替你留在');
    expect(names(true)).toHaveLength(3);
    expect(onShelf()).toEqual(s().kept);
    expect(s().kept.some(({ id }) => id === oldest.id)).toBe(false);
    // and if that is not enough, it is still there
    const before = s().kept;
    shelf.items.set('train-sandbox:layout:big', full + 'x'.repeat(100_000));
    change();
    s().loadSample('town');
    expect(said()).toContain('没能留下');
    expect(s().kept).toEqual(before);
    expect(onShelf()).toEqual(before);
  });

  it('makes room for the next ones: only the last three are kept', () => {
    s().keep();
    for (const id of ['eight', 'pass', 'tram', 'start', 'town']) {
      change();
      s().loadSample(id);
    }
    expect(names()).toEqual(['小镇环线']);
    expect(names(true)).toHaveLength(3);
    expect(onShelf()).toHaveLength(4);
    // the oldest of them is put up, and is not thrown away for it
    change();
    const oldest = s().kept.at(-1)!;
    s().openKept(oldest.id);
    expect(s().kept.some((k) => k.id === oldest.id)).toBe(true);
  });

  it('is one like all others once it has a name', () => {
    change();
    s().loadSample('eight');
    const [spare] = s().kept;
    s().renameKept(spare.id, spare.name);
    expect(s().kept[0]).not.toHaveProperty('spare');
    // or once it is put away from the table
    change();
    s().loadSample('pass');
    s().openKept(s().kept.find((k) => k.spare)!.id);
    s().keep();
    expect(s().kept.some((k) => k.spare)).toBe(false);
    expect(s().naming).toBe(s().origin?.id);
  });
});

describe('names', () => {
  it('are never the same twice', () => {
    const kept = ['山线', '山线 2', '2026', '海 99'].map((name): Kept => ({ id: name, name, time: 0, data: saveOf(s()) }));
    expect(['河线', '山线', '山线 2', '2026', '海 99'].map((name) => freshName(name, kept))).toEqual(['河线', '山线 3', '山线 3', '2026 2', '海 100']);
  });

  it('stay as they are if nothing is written, and have nothing in them that cannot be read', () => {
    s().keep();
    const [{ id }] = s().kept;
    s().renameKept(id, '   ');
    expect(names()).toEqual(['小镇环线']);
    s().renameKept(id, ' 江边\n小镇 ');
    expect(names()).toEqual(['江边 小镇']);
  });
});

describe('files', () => {
  const file = (name: string) => serializeFile({ name, time: 0, data: { ...saveOf(s()), scenery: [] } });

  it('are put up at once if there is only one, and kept', () => {
    const text = file('朋友的');
    s().bringIn([{ name: 'x.json', text }]);
    expect(names()).toEqual(['朋友的']);
    expect(s().layout.scenery).toEqual([]);
    expect(s().origin?.id).toBe(s().kept[0].id);
    s().undo();
    expect(s().layout.scenery.length).toBeGreaterThan(0);
  });

  it('go on the shelf if there are several', () => {
    const { layout } = s();
    s().bringIn([{ name: 'a.json', text: file('甲') }, { name: '乙.json', text: file('') }, { name: 'c.txt', text: 'hello' }]);
    expect(names().sort()).toEqual(['乙', '甲']);
    expect(s().layout).toBe(layout);
    expect(s().drawer).toBe('mine');
    expect(said()).toContain('导入了 2 张');
    expect(said()).toContain('c.txt');
  });

  it('that are no layouts are refused', () => {
    s().bringIn([{ name: 'cat.json', text: '{"cat":1}' }]);
    expect(said()).toContain('“cat.json”不是火车沙盘的布局');
    s().bringIn([{ name: 'new.json', text: '{"version":99,"pieces":[]}' }]);
    expect(said()).toContain('更新的版本');
    expect(s().toast?.fine).toBeUndefined();
    expect(s().kept).toEqual([]);
  });
});
