import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder, Moved } from './bridge.d.ts';

/** The parts of Electron that the folder needs: channels to be called, and a dialog in which `chosen` is picked. */
const electron = vi.hoisted(() => ({ root: '', chosen: '', channels: new Map<string, (event: object, ...args: unknown[]) => unknown>() }));

vi.mock('electron', () => {
  const listen = (channel: string, act: (event: object, ...args: unknown[]) => unknown) => void electron.channels.set(channel, act);
  return {
    app: { getPath: (what: string) => join(electron.root, what === 'exe' ? 'program/TrainSandbox.exe' : what) },
    ipcMain: { on: listen, handle: listen },
    dialog: { showOpenDialog: async () => ({ filePaths: electron.chosen ? [electron.chosen] : [] }) },
    BrowserWindow: { fromWebContents: () => null },
    shell: {},
  };
});

const data = () => join(electron.root, 'userData');
const usual = () => join(data(), 'layouts');
const there = (folder: string) => readdirSync(folder).sort();
const text = (what = 1) => JSON.stringify({ app: 'train-sandbox', version: 5, what });

const read = () => electron.channels.get('layouts:read')!({}) as Promise<Folder>;
/** The page waits until the event has its answer. */
const ask = (channel: string, ...args: unknown[]) =>
  new Promise((answer) => void electron.channels.get(channel)!({ set returnValue(value: unknown) { answer(value); } }, ...args));
const write = (...args: [name: string, text: string, old?: string]) => ask('layouts:write', ...args);
const move = (folder: string) => {
  electron.chosen = folder;
  return electron.channels.get('layouts:move')!({}) as Promise<Moved | null>;
};

/** What is started again reads its notes again. */
async function start(): Promise<void> {
  vi.resetModules();
  (await import('./layouts.ts')).serveLayouts();
}

beforeEach(async () => {
  electron.root = realpathSync(mkdtempSync(join(tmpdir(), 'train-sandbox-')));
  mkdirSync(data());
  mkdirSync(join(electron.root, 'program'));
  writeFileSync(join(electron.root, 'program/TrainSandbox.exe'), '');
  await start();
});

afterEach(() => rmSync(electron.root, { recursive: true }));

describe('the folder for the layouts', () => {
  it('has a file for each of them, and says what is in it', async () => {
    expect(await read()).toEqual({ path: usual(), shut: false, files: [] });
    expect(await write('山线.json', text())).toBe('山线.json');
    expect(await read()).toMatchObject({ files: [{ name: '山线.json', text: text() }] });
    expect(await ask('layouts:remove', '山线.json')).toBe(true);
    expect((await read()).files).toEqual([]);
  });

  it('never writes over another one', async () => {
    await write('山线.json', text(1));
    expect(await write('山线.json', text(2))).toBe('山线 2.json');
    expect(await write('山线.json', text(3), '山线 2.json')).toBe('山线 2.json');
    expect(await write('山线.json', text(4), '山线.json')).toBe('山线.json');
    expect((await read()).files.map((file) => [file.name, file.text]).sort()).toEqual([['山线 2.json', text(3)], ['山线.json', text(4)]]);
  });

  it('gives it another name when it has got one', async () => {
    await write('山线.json', text(1));
    expect(await write('海线.json', text(2), '山线.json')).toBe('海线.json');
    expect(there(usual())).toEqual(['海线.json']);
    // the file is gone in the meantime
    expect(await write('河线.json', text(3), '没有.json')).toBe('河线.json');
    expect(await write('河线.json', text(4), '河线.json')).toBe('河线.json');
    expect(there(usual())).toEqual(['河线.json', '海线.json']);
  });

  it('leaves alone whatever is no layout, and everything outside of it', async () => {
    await write('山线.json', text());
    writeFileSync(join(usual(), 'other.json'), '{"app":"another"}');
    writeFileSync(join(usual(), '._山线.json'), text());
    writeFileSync(join(usual(), 'edited.JSON'), '\uFEFF{\n  "app" : "train-sandbox" }');
    mkdirSync(join(usual(), 'folder.json'));
    expect((await read()).files.map(({ name }) => name).sort()).toEqual(['edited.JSON', '山线.json']);
    writeFileSync(join(data(), 'mine.json'), 'x');
    for (const name of ['../mine.json', join(data(), 'mine.json'), 'mine.txt', '..']) {
      expect(await write(name, text())).toBeNull();
      expect(await write('海线.json', text(), name)).toBeNull();
      expect(await ask('layouts:remove', name)).toBe(false);
    }
    expect((await read()).files).toHaveLength(2);
    expect(readFileSync(join(data(), 'mine.json'), 'utf8')).toBe('x');
  });
});

describe('another folder', () => {
  it('gets all of them, and is still the one after a start', async () => {
    await write('山线.json', text(1));
    await write('海线.json', text(2));
    writeFileSync(join(usual(), 'other.json'), '{}');
    const disk = join(electron.root, 'disk');
    mkdirSync(disk);
    expect(await move(disk)).toEqual({ path: disk, count: 2 });
    expect(there(disk)).toEqual(['山线.json', '海线.json'].sort());
    expect(there(usual())).toEqual(['other.json']);
    await start();
    expect(await read()).toMatchObject({ path: disk, shut: false, files: [{}, {}] });
    // nobody has chosen any
    expect(await move('')).toBeNull();
    expect(await move(disk)).toEqual({ trouble: expect.stringContaining('本来就') });
  });

  it('gets one of its own inside if there are other things', async () => {
    await write('山线.json', text());
    const disk = join(electron.root, 'disk');
    const own = join(disk, '火车沙盘布局');
    mkdirSync(disk);
    writeFileSync(join(disk, 'photo.jpg'), '');
    expect(await move(disk)).toEqual({ path: own, count: 1 });
    expect(await move(own)).toEqual({ trouble: expect.stringContaining('本来就') });
    expect(await move(disk)).toEqual({ trouble: expect.stringContaining('本来就') });
    // the usual one again, which is empty now but for what the system leaves there
    writeFileSync(join(usual(), '.DS_Store'), '');
    expect(await move(usual())).toEqual({ path: usual(), count: 1 });
    // and one that has layouts in it already takes them as it is
    writeFileSync(join(disk, 'photo.json'), text(7));
    expect(await move(disk)).toEqual({ path: disk, count: 1 });
  });

  it('keeps what it has under the same names', async () => {
    const disk = join(electron.root, 'disk');
    mkdirSync(disk);
    writeFileSync(join(disk, '山线.json'), text(1));
    writeFileSync(join(disk, '海线.json'), text(2));
    await write('山线.json', text(1));
    await write('海线.json', text(3));
    expect(await move(disk)).toEqual({ path: disk, count: 2 });
    expect((await read()).files.map((file) => [file.name, file.text]).sort()).toEqual([['山线.json', text(1)], ['海线 2.json', text(3)], ['海线.json', text(2)]].sort());
  });

  it('is told to be gone, and nothing is made in its place', async () => {
    const disk = join(electron.root, 'disk');
    mkdirSync(disk);
    await write('山线.json', text());
    await move(disk);
    renameSync(disk, `${disk}-away`);
    expect(await read()).toEqual({ path: disk, shut: true, files: [] });
    expect(await write('海线.json', text())).toBeNull();
    expect(await ask('layouts:remove', '山线.json')).toBe(false);
    expect(existsSync(disk)).toBe(false);
    // it has been put elsewhere, and is found again
    expect(await move(`${disk}-away`)).toEqual({ path: `${disk}-away`, count: 0 });
    expect((await read()).files).toHaveLength(1);
  });

  it('is refused if nothing can be written there, or if it belongs to the program', async () => {
    await write('山线.json', text());
    const disk = join(electron.root, 'disk');
    mkdirSync(disk);
    chmodSync(disk, 0o555);
    expect(await move(disk)).toEqual({ trouble: '那个文件夹写不进去' });
    chmodSync(disk, 0o755);
    const program = join(electron.root, 'program');
    mkdirSync(join(program, 'mine'));
    for (const folder of [program, join(program, 'mine')]) expect(await move(folder)).toEqual({ trouble: expect.stringContaining('会清空') });
    // all is as it was
    expect(await read()).toMatchObject({ path: usual(), files: [{ name: '山线.json' }] });
    expect(there(disk)).toEqual([]);
  });
});
