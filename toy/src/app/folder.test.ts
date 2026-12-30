import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayoutFolder, Moved } from '../../desktop/bridge';
import { serializeFile } from '../core/save';
import { useStore } from './store';
import { saveOf } from './store/saved';

/** One's own layouts in the folder of the application. What the folder itself does is tested with it, in desktop/layouts.test.ts. */

const s = () => useStore.getState();
const said = () => s().toast?.text ?? '';
const names = () => s().kept.map((k) => k.name).sort();

/** A folder that is only thought of. */
class Files implements LayoutFolder {
  files = new Map<string, string>();
  path = '/layouts';
  shut = false;
  moved: Moved | null = null;
  async read() {
    const files = this.shut ? [] : [...this.files].map(([name, text]) => ({ name, text }));
    return { path: this.path, shut: this.shut, files };
  }
  write(name: string, text: string, old?: string) {
    if (this.shut) return null;
    let free = name;
    for (let n = 2; free !== old && this.files.has(free); n++) free = name.replace('.json', ` ${n}.json`);
    if (old) this.files.delete(old);
    this.files.set(free, text);
    return free;
  }
  remove(name: string) {
    if (this.shut) return false;
    this.files.delete(name);
    return true;
  }
  async move() {
    if (this.moved && 'path' in this.moved) this.path = this.moved.path;
    return this.moved;
  }
  show() {}
}

let folder: Files;
let shelf: Map<string, string>;
let clock = Date.UTC(2026, 11, 28, 3, 0);

beforeEach(async () => {
  folder = new Files();
  shelf = new Map();
  vi.stubGlobal('layoutFolder', folder);
  vi.stubGlobal('localStorage', {
    get length() {
      return shelf.size;
    },
    key: (i: number) => [...shelf.keys()][i] ?? null,
    getItem: (key: string) => shelf.get(key) ?? null,
    setItem: (key: string, text: string) => void shelf.set(key, text),
    removeItem: (key: string) => void shelf.delete(key),
  });
  vi.spyOn(Date, 'now').mockImplementation(() => (clock += 60_000));
  s().loadSample('town');
  useStore.setState({ kept: [], sealed: 0, place: null, naming: null, past: [], future: [], toast: null });
  shelf.clear();
  await s().lookAgain();
});

const file = (name: string, more: object = {}) => serializeFile({ name, time: 7, data: saveOf(s()), ...more });
/** Take away the last piece of scenery. */
function change(): void {
  s().setMode('build');
  s().clickScenery(s().layout.scenery.at(-1)!.id);
  s().deleteSelected();
}

describe('one’s own layouts', () => {
  it('are files, called like them', async () => {
    expect(s().place).toEqual({ path: '/layouts', shut: false });
    s().keep();
    expect([...folder.files.keys()]).toEqual(['小镇环线.json']);
    const { id } = s().kept[0];
    s().renameKept(id, '江边: 小镇?');
    expect([...folder.files.keys()]).toEqual(['江边_ 小镇_.json']);
    change();
    s().keep();
    expect(folder.files.size).toBe(1);
    // the next time all is as it was
    const before = s().kept;
    expect(before).toMatchObject([{ id, name: '江边: 小镇?', file: '江边_ 小镇_.json' }]);
    useStore.setState({ kept: [] });
    await s().lookAgain();
    expect(s().kept).toEqual(before);
    expect(s().kept[0].data).toBe(before[0].data);
    s().discard(id);
    expect(folder.files.size).toBe(0);
    expect(shelf.size).toBe(0);
  });

  it('are taken there from the shelf of the page, where all of them were before', async () => {
    shelf.set('train-sandbox:layout:kabcdefg1', file('山线'));
    shelf.set('train-sandbox:layout:kabcdefg2', file('自动留下的', { spare: true }));
    shelf.set('train-sandbox:layout:kabcdefg3', '{"version":99,"pieces":[]}');
    // it was taken there the last time, but the power went before it could be taken off the shelf
    shelf.set('train-sandbox:layout:kabcdefg4', file('海线'));
    folder.files.set('海线.json', file('海线', { id: 'kabcdefg4' }));
    folder.files.set('山线.json', file('山线', { id: 'kabcdefg5' }));
    await s().lookAgain();
    expect([...folder.files.keys()].sort()).toEqual(['山线 2.json', '山线.json', '海线.json'].sort());
    expect([...shelf.keys()]).toEqual(['train-sandbox:layout:kabcdefg2', 'train-sandbox:layout:kabcdefg3']);
    expect(s().kept.find((k) => k.id === 'kabcdefg1')).toMatchObject({ name: '山线 2', file: '山线 2.json' });
    expect(s().kept).toHaveLength(4);
    expect(s().sealed).toBe(1);
  });

  it('go there once they are given a name, and what nobody has put away does not', async () => {
    change();
    s().loadSample('eight');
    expect(folder.files.size).toBe(0);
    const [spare] = s().kept;
    expect(spare.spare).toBe(true);
    s().renameKept(spare.id, '留下的');
    expect([...folder.files.keys()]).toEqual(['留下的.json']);
    expect(shelf.size).toBe(0);
    expect(s().kept).toMatchObject([{ id: spare.id, name: '留下的' }]);
    expect(s().kept[0]).not.toHaveProperty('spare');
  });
});

describe('what somebody does in the folder', () => {
  it('is seen when it is looked into again', async () => {
    s().keep();
    s().renameKept(s().kept[0].id, '山线');
    const [{ id }] = s().kept;
    const text = folder.files.get('山线.json')!;
    folder.files = new Map([
      ['山线 - 副本.json', text],
      ['山线 2.json', text],
      ['山线.json', text],
      ['朋友发来的.json', file('山线')],
      ['坏的.json', '{"app":"train-sandbox"'],
    ]);
    await s().lookAgain();
    expect(names()).toEqual(['山线', '山线 - 副本', '山线 2', '朋友发来的'].sort());
    expect(s().kept.find((k) => k.id === id)?.file).toBe('山线.json');
    expect(new Set(s().kept.map((k) => k.id)).size).toBe(4);
    expect(s().sealed).toBe(1);
    // one of them is given another name there, and is still the one that the table was put up from
    folder.files = new Map([['海线.json', text]]);
    await s().lookAgain();
    expect(s().kept).toMatchObject([{ id, name: '海线' }]);
    expect(s().origin?.id).toBe(id);
    s().keep();
    expect([...folder.files.keys()]).toEqual(['海线.json']);
  });

  it('is what counts, even while it is being read', async () => {
    const looking = s().lookAgain();
    s().keep();
    await looking;
    expect(names()).toEqual(['小镇环线']);
  });

  it('may be to drop a file of it on the table, which is that layout and no other', () => {
    s().keep();
    const [text] = folder.files.values();
    s().loadSample('eight');
    s().bringIn([{ name: '小镇环线.json', text }]);
    expect(s().kept).toHaveLength(1);
    expect(s().origin?.id).toBe(s().kept[0].id);
    // somebody else's is another one, whatever it is called
    s().bringIn([{ name: 'x.json', text: file('小镇环线', { id: 'kabcdefg9' }) }]);
    expect(names()).toEqual(['小镇环线', '小镇环线 2']);
  });
});

describe('a folder that cannot be opened', () => {
  it('takes nothing, and nothing is forgotten for that', async () => {
    s().keep();
    const { kept } = s();
    folder.shut = true;
    await s().lookAgain();
    expect(s().place?.shut).toBe(true);
    expect(s().kept).toBe(kept);
    change();
    s().keep();
    expect(said()).toContain('没存进去');
    expect(s().kept).toBe(kept);
    s().discard(kept[0].id);
    expect(said()).toContain('没能删掉');
    expect(s().kept).toBe(kept);
    // what is about to be lost is still kept by the page
    s().loadSample('eight');
    expect(s().kept).toHaveLength(2);
    folder.shut = false;
    await s().lookAgain();
    expect(s().place?.shut).toBe(false);
    expect(s().kept).toHaveLength(2);
  });
});

describe('another folder', () => {
  it('is said to be the one from now on, or why it is not', async () => {
    folder.moved = { path: '/disk', count: 3 };
    await s().movePlace();
    expect(s().place).toEqual({ path: '/disk', shut: false });
    expect(said()).toMatch(/“\/disk”.*3 张/);
    folder.moved = { trouble: '那张盘满了' };
    await s().movePlace();
    expect(said()).toContain('那张盘满了');
    useStore.setState({ toast: null });
    folder.moved = null;
    await s().movePlace();
    expect(s().toast).toBeNull();
  });
});
