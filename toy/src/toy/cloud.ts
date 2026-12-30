/**
 * Toy cloud storage for the table, the shelf of layouts and the sound settings.
 *
 * Cloud values are small and rate limited, so all text is gzipped, Base64-encoded and
 * spread over at most 126 chunk keys (plus one metadata key and one sound key). Local storage
 * is always written first; the cloud is a backup that follows a few seconds later.
 */

import { useStore } from '../app/store';
import { holdAutosave } from '../app/store/autosave';
import { type Kept, inOrder } from '../app/store/kept';
import { MODE_KEY, ORIGIN_KEY, SAVED_AT_KEY, STORAGE_KEY } from '../app/store/saved';
import { SHELF_AT_KEY, SHELF_PREFIX } from '../app/store/shelf';
import { SOUND_KEY, useSettings } from '../sound/settings';
import { parseFile, serializeFile } from '../core/save';
import { packText, unpackText } from './codec';
import { inToyContainer, retryRateLimited, toySdk, withTimeout } from './sdk';

const META_KEY = 'train_meta';
const SOUND_KEY_CLOUD = 'train_sound';
const ACTIVE_PREFIX = 'train_a_';
const SHELF_CLOUD_PREFIX = 'train_b_';

/** One metadata key, one sound key, and at most 126 chunks: 128 keys altogether. */
const MAX_CHUNKS = 126;
const MAX_KEYS = 128;
const DEBOUNCE_MS = 9000;
const REQUEST_TIMEOUT_MS = 7000;

interface PartMeta {
  /** How many chunks there are. */
  n: number;
  /** Checksum and Base64 length of everything the chunks join into. */
  h: string;
  l: number;
  /** When this part was written locally, by the clock of the device that wrote it. */
  t: number;
}

interface CloudMeta {
  v: 1;
  at: number;
  a?: PartMeta;
  b?: PartMeta;
}

interface ActiveSnapshot {
  text: string;
  mode: string;
  origin: string;
  at: number;
}

interface ShelfEntry {
  id: string;
  text: string;
  time: number;
  spare: boolean;
}

interface ShelfSnapshot {
  entries: ShelfEntry[];
  at: number;
}

interface SoundSnapshot {
  on: boolean;
  all: number;
  trains: number;
  world: number;
  desk: number;
  at: number;
}

type Part = 'active' | 'shelf' | 'sound';
const NONE: Record<Part, boolean> = { active: false, shelf: false, sound: false };

let started = false;
let ready = false;
let applying = false;
let writing = false;
let pending: Record<Part, boolean> = { ...NONE };
let timer: number | undefined;
let retryTimer: number | undefined;
/** A layout the local cache could not hold must be written without the usual debounce. */
let urgent = false;
let failures = 0;
let lastMeta: CloudMeta | null = null;
let lastKept = useStore.getState().kept;
let recentActive = false;
let recentShelf = false;
let recentSound = false;
let trimmedNotice = false;
let hadLocalActiveAtStart = false;
let localActiveAtStart = 0;
let userInteracted = false;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The local cache is full. The cloud copy below can still succeed.
  }
};

function readActiveLocal(): ActiveSnapshot | null {
  const text = read(STORAGE_KEY);
  if (!text) return null;
  return {
    text,
    mode: read(MODE_KEY) === 'run' ? 'run' : 'build',
    origin: read(ORIGIN_KEY) ?? 'null',
    at: Number(read(SAVED_AT_KEY)) || 0,
  };
}

function readShelfLocal(): ShelfSnapshot {
  const entries: ShelfEntry[] = [];
  let newest = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      if (!key.startsWith(SHELF_PREFIX)) continue;
      const id = key.slice(SHELF_PREFIX.length);
      const text = localStorage.getItem(key) ?? '';
      let time = 0;
      let spare = false;
      try {
        const parsed = JSON.parse(text) as { time?: unknown; spare?: unknown };
        time = Number(parsed?.time) || 0;
        spare = parsed?.spare === true;
      } catch {
        // A half-written entry stays on the shelf; it just cannot be dated.
      }
      entries.push({ id, text, time, spare });
      newest = Math.max(newest, time);
    }
  } catch {
    // No storage in this context.
  }
  return { entries, at: Math.max(Number(read(SHELF_AT_KEY)) || 0, newest) };
}

/** The layouts kept by the running app are the source of truth; local storage may only hold part of them. */
function shelfFromState(): ShelfSnapshot {
  const kept = useStore.getState().kept;
  const entries: ShelfEntry[] = kept.map((entry) => ({
    id: entry.id,
    text: serializeFile({
      name: entry.name,
      time: entry.time,
      ...(entry.spare ? { spare: true } : {}),
      data: entry.data,
    }),
    time: entry.time,
    spare: !!entry.spare,
  }));
  const newest = kept.reduce((latest, entry) => Math.max(latest, entry.time), 0);
  return { entries, at: Math.max(Date.now(), newest) };
}

function readSoundLocal(): SoundSnapshot {
  const fallback: SoundSnapshot = { on: true, all: 0.7, trains: 0.8, world: 0.6, desk: 0.6, at: 0 };
  try {
    const parsed = JSON.parse(read(SOUND_KEY) ?? 'null') as Partial<Record<keyof SoundSnapshot, unknown>> | null;
    if (!parsed) return fallback;
    const volume = (value: unknown, usual: number): number =>
      typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : usual;
    return {
      on: typeof parsed.on === 'boolean' ? parsed.on : true,
      all: volume(parsed.all, 0.7),
      trains: volume(parsed.trains, 0.8),
      world: volume(parsed.world, 0.6),
      desk: volume(parsed.desk, 0.6),
      at: Number(parsed.at) || 0,
    };
  } catch {
    return fallback;
  }
}

function chunksOf(prefix: string, count: number, values: Record<string, string>): string[] | null {
  const chunks: string[] = [];
  for (let i = 0; i < count; i++) {
    const value = values[`${prefix}${i}`];
    if (typeof value !== 'string') return null;
    chunks.push(value);
  }
  return chunks;
}

function parseMeta(raw: string | undefined): CloudMeta | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CloudMeta>;
    if (value.v !== 1) return null;
    const part = (entry: unknown): PartMeta | undefined => {
      if (!entry || typeof entry !== 'object') return undefined;
      const p = entry as Partial<PartMeta>;
      if (!Number.isInteger(p.n) || p.n! < 0 || p.n! > MAX_CHUNKS) return undefined;
      if (typeof p.h !== 'string' || !Number.isInteger(p.l) || p.l! < 0) return undefined;
      return { n: p.n!, h: p.h, l: p.l!, t: Number(p.t) || 0 };
    };
    value.a = part(value.a);
    value.b = part(value.b);
    if (value.a && value.a.n === 0) value.a = undefined;
    if (value.b && value.b.n === 0) value.b = undefined;
    return value as CloudMeta;
  } catch {
    return null;
  }
}

function parseActive(meta: PartMeta, values: Record<string, string>): ActiveSnapshot | null {
  const chunks = chunksOf(ACTIVE_PREFIX, meta.n, values);
  if (!chunks) return null;
  const text = unpackText(chunks, { hash: meta.h, length: meta.l });
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as Partial<ActiveSnapshot>;
    if (typeof parsed.text !== 'string') return null;
    return {
      text: parsed.text,
      mode: parsed.mode === 'run' ? 'run' : 'build',
      origin: typeof parsed.origin === 'string' ? parsed.origin : 'null',
      at: Number(parsed.at) || meta.t || 0,
    };
  } catch {
    return null;
  }
}

function parseShelf(meta: PartMeta, values: Record<string, string>): ShelfSnapshot | null {
  const chunks = chunksOf(SHELF_CLOUD_PREFIX, meta.n, values);
  if (!chunks) return null;
  const text = unpackText(chunks, { hash: meta.h, length: meta.l });
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as { entries?: unknown; at?: unknown };
    if (!Array.isArray(parsed.entries)) return null;
    const entries: ShelfEntry[] = [];
    for (const raw of parsed.entries) {
      const item = raw as Partial<ShelfEntry>;
      if (typeof item?.id !== 'string' || typeof item.text !== 'string') continue;
      entries.push({ id: item.id, text: item.text, time: Number(item.time) || 0, spare: item.spare === true });
    }
    return { entries, at: Number(parsed.at) || meta.t || 0 };
  } catch {
    return null;
  }
}

function parseSound(raw: string | undefined): SoundSnapshot | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SoundSnapshot>;
    if (typeof value.on !== 'boolean') return null;
    const volume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
    return {
      on: value.on,
      all: volume(value.all),
      trains: volume(value.trains),
      world: volume(value.world),
      desk: volume(value.desk),
      at: Number(value.at) || 0,
    };
  } catch {
    return null;
  }
}

function packActive(snapshot: ActiveSnapshot): { meta: PartMeta; chunks: string[] } | null {
  const packed = packText(JSON.stringify(snapshot));
  if (packed.chunks.length > MAX_CHUNKS) return null;
  return { meta: { n: packed.chunks.length, h: packed.hash, l: packed.length, t: snapshot.at }, chunks: packed.chunks };
}

/** Keep named layouts first and (among equals) newer ones, so an oversized shelf loses the least. */
const shelfOrder = (a: ShelfEntry, b: ShelfEntry): number => Number(a.spare) - Number(b.spare) || b.time - a.time;

function packShelf(snapshot: ShelfSnapshot, budget: number): { meta: PartMeta; chunks: string[]; trimmed: number } | null {
  if (budget <= 0 || snapshot.entries.length === 0) return null;
  const all = [...snapshot.entries].sort(shelfOrder);
  const at = snapshot.at || all.reduce((newest, entry) => Math.max(newest, entry.time), 0);
  for (let count = all.length; count > 0; count--) {
    const kept = all.slice(0, count);
    const packed = packText(JSON.stringify({ entries: kept, at }));
    if (packed.chunks.length <= budget) {
      return { meta: { n: packed.chunks.length, h: packed.hash, l: packed.length, t: at }, chunks: packed.chunks, trimmed: all.length - count };
    }
  }
  return null;
}

function removeLocalShelfExcept(keep: Set<string>): void {
  try {
    const remove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      if (key.startsWith(SHELF_PREFIX) && !keep.has(key.slice(SHELF_PREFIX.length))) remove.push(key);
    }
    for (const key of remove) localStorage.removeItem(key);
  } catch {
    // nothing to clean up
  }
}

function replaceShelfLocal(snapshot: ShelfSnapshot): void {
  const ordered = [...snapshot.entries].sort(shelfOrder);
  const keep = new Set(ordered.map((entry) => entry.id));
  removeLocalShelfExcept(keep);
  // The local shelf is a best-effort cache. Keep the named and newer layouts first; anything that
  // does not fit is still in the cloud and remains part of the app state until the next reload.
  for (const entry of ordered) write(SHELF_PREFIX + entry.id, entry.text);
  write(SHELF_AT_KEY, String(snapshot.at));
  const kept: Kept[] = [];
  let sealed = 0;
  for (const entry of ordered) {
    const file = parseFile(entry.text);
    if (typeof file === 'string') {
      sealed++;
      continue;
    }
    kept.push({ ...file, name: file.name || '布局', id: entry.id });
  }
  useStore.setState({ kept: inOrder(kept), sealed });
  lastKept = useStore.getState().kept;
}

function applyActive(snapshot: ActiveSnapshot): void {
  write(STORAGE_KEY, snapshot.text);
  write(MODE_KEY, snapshot.mode);
  write(ORIGIN_KEY, snapshot.origin);
  write(SAVED_AT_KEY, String(snapshot.at));
}

function message(text: string): void {
  try {
    useStore.getState().notify(text, true);
  } catch {
    // A message is a convenience, not part of the save.
  }
}

function cloud() {
  const sdk = toySdk();
  if (!sdk || !inToyContainer()) return null;
  if (typeof sdk.getCloudStorage !== 'function' || typeof sdk.setCloudStorage !== 'function') return null;
  return sdk;
}

async function readCloud(sdk: NonNullable<ReturnType<typeof cloud>>): Promise<{
  meta: CloudMeta | null;
  active: ActiveSnapshot | null;
  shelf: ShelfSnapshot | null;
  sound: SoundSnapshot | null;
}> {
  const head = await retryRateLimited(
    () => withTimeout(Promise.resolve(sdk.getCloudStorage!([META_KEY, SOUND_KEY_CLOUD])), REQUEST_TIMEOUT_MS, 'getCloudStorage'),
    1,
  );
  const meta = parseMeta(head[META_KEY]);
  const keys: string[] = [];
  for (let i = 0; i < (meta?.a?.n ?? 0); i++) keys.push(`${ACTIVE_PREFIX}${i}`);
  for (let i = 0; i < (meta?.b?.n ?? 0); i++) keys.push(`${SHELF_CLOUD_PREFIX}${i}`);
  let chunks: Record<string, string> = {};
  if (keys.length) {
    chunks = await retryRateLimited(
      () => withTimeout(Promise.resolve(sdk.getCloudStorage!(keys)), REQUEST_TIMEOUT_MS, 'getCloudStorage'),
      1,
    );
  }
  return {
    meta,
    active: meta?.a ? parseActive(meta.a, chunks) : null,
    shelf: meta?.b ? parseShelf(meta.b, chunks) : null,
    sound: parseSound(head[SOUND_KEY_CLOUD]),
  };
}

async function writeCloud(sdk: NonNullable<ReturnType<typeof cloud>>): Promise<void> {
  const active = readActiveLocal();
  const shelf = shelfFromState();
  const sound = readSoundLocal();
  const activePart = active ? packActive(active) : null;
  const shelfPart = activePart
    ? packShelf(shelf, MAX_CHUNKS - activePart.chunks.length)
    : packShelf(shelf, MAX_CHUNKS);

  const at = Date.now();
  const meta: CloudMeta = { v: 1, at };
  const payload: Record<string, string> = {};
  if (activePart) {
    meta.a = activePart.meta;
    activePart.chunks.forEach((chunk, i) => {
      payload[`${ACTIVE_PREFIX}${i}`] = chunk;
    });
  }
  if (shelfPart) {
    meta.b = shelfPart.meta;
    shelfPart.chunks.forEach((chunk, i) => {
      payload[`${SHELF_CLOUD_PREFIX}${i}`] = chunk;
    });
  }
  payload[SOUND_KEY_CLOUD] = JSON.stringify(sound);
  payload[META_KEY] = JSON.stringify(meta);

  if (Object.keys(payload).length > MAX_KEYS) throw new Error('cloud save has too many keys');
  for (const [key, value] of Object.entries(payload)) {
    if (value.length > 1024) throw new Error(`cloud value too long: ${key} (${value.length})`);
  }

  await retryRateLimited(
    () => withTimeout(Promise.resolve(sdk.setCloudStorage!(payload)), REQUEST_TIMEOUT_MS, 'setCloudStorage'),
    2,
  );

  // A new, smaller save can leave chunks behind from an older one. Drop them in one batch.
  const stale: string[] = [];
  if (lastMeta) {
    const oldA = lastMeta.a?.n ?? 0;
    const oldB = lastMeta.b?.n ?? 0;
    const newA = meta.a?.n ?? 0;
    const newB = meta.b?.n ?? 0;
    for (let i = newA; i < oldA; i++) stale.push(`${ACTIVE_PREFIX}${i}`);
    for (let i = newB; i < oldB; i++) stale.push(`${SHELF_CLOUD_PREFIX}${i}`);
  }
  if (stale.length && typeof sdk.removeCloudStorage === 'function') {
    try {
      await sdk.removeCloudStorage(stale);
    } catch {
      // Leftover chunks only waste space; the metadata no longer points at them.
    }
  }
  lastMeta = meta;
  if (shelfPart?.trimmed && !trimmedNotice) {
    trimmedNotice = true;
    message('云存档空间有限，只同步了较新的布局；其余可能只在本机缓存中，请及时导出文件保存');
  }
}

function arm(delay: number): void {
  window.clearTimeout(timer);
  if (!ready) return;
  timer = window.setTimeout(() => void flushToyCloud(), urgent ? 0 : delay);
}

function mark(part: Part): void {
  pending[part] = true;
  if (part === 'active') recentActive = true;
  if (part === 'shelf') recentShelf = true;
  if (part === 'sound') recentSound = true;
  arm(DEBOUNCE_MS);
}

export async function flushToyCloud(): Promise<boolean> {
  const sdk = cloud();
  if (!sdk || !ready || writing) return false;
  if (!pending.active && !pending.shelf && !pending.sound) return true;
  window.clearTimeout(retryTimer);
  pending = { ...NONE };
  urgent = false;
  writing = true;
  let failed = false;
  try {
    await writeCloud(sdk);
    failures = 0;
    return true;
  } catch {
    pending = { active: true, shelf: true, sound: true };
    // One later attempt, not a tight retry. The local copy remains complete in the meantime.
    failed = true;
    if (failures < 2) {
      failures++;
      retryTimer = window.setTimeout(() => void flushToyCloud(), 30000);
    }
    return false;
  } finally {
    writing = false;
    if (!failed && (pending.active || pending.shelf || pending.sound)) arm(DEBOUNCE_MS);
  }
}

async function restoreFromCloud(): Promise<void> {
  const sdk = cloud();
  if (!sdk) return;
  let found: Awaited<ReturnType<typeof readCloud>> | null = null;
  try {
    found = await readCloud(sdk);
  } catch {
    // Offline, a preview that forbids reads, or a rate limit that outlived its retries.
    found = null;
  }
  if (!found) {
    ready = true;
    if (pending.active || pending.shelf || pending.sound) arm(DEBOUNCE_MS);
    return;
  }
  lastMeta = found.meta;

  let reload = false;
  applying = true;
  try {
    const localActive = readActiveLocal();
    const localShelf = readShelfLocal();
    const localSound = readSoundLocal();

    const localTime = userInteracted ? (localActive?.at ?? 0) : localActiveAtStart;
    const takeActive =
      !!found.active &&
      ((!hadLocalActiveAtStart && !userInteracted) || (!recentActive && found.active.at > localTime));

    // Do not replace edits that the player made while this read was still in flight.
    if (takeActive && found.active) {
      applyActive(found.active);
      reload = true;
    } else if (found.shelf && !recentShelf && found.shelf.at >= localShelf.at) {
      replaceShelfLocal(found.shelf);
    }

    if (found.sound && !recentSound && found.sound.at > localSound.at) {
      useSettings.setState({
        on: found.sound.on,
        all: found.sound.all,
        trains: found.sound.trains,
        world: found.sound.world,
        desk: found.sound.desk,
      });
    }
  } finally {
    applying = false;
  }

  if (reload) {
    // The store, the camera and the train simulation all read their starting point once. A reload
    // is the one honest way to put a cloud table on screen; the just-written timestamp stops a loop.
    pending = { ...NONE };
    holdAutosave();
    ready = true;
    window.location.reload();
    return;
  }

  ready = true;
  if (pending.active || pending.shelf || pending.sound) arm(DEBOUNCE_MS);
}

/** Call once after the app is mounted and the local store has opened. */
export function startToyCloud(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const sdk = cloud();
  if (!sdk) return;
  const before = readActiveLocal();
  hadLocalActiveAtStart = !!before;
  localActiveAtStart = before?.at ?? 0;
  const touched = (): void => {
    userInteracted = true;
  };
  window.addEventListener('pointerdown', touched, { capture: true, passive: true });
  window.addEventListener('keydown', touched, { capture: true });
  window.addEventListener('touchstart', touched, { capture: true, passive: true });

  window.addEventListener('train:saved', () => {
    // An autosave caused by the first render is not an edit; it must not hide a cloud copy.
    if (!ready && !userInteracted) return;
    mark('active');
  });
  window.addEventListener('train:shelf-overflow', () => {
    // A layout the local cache could not hold must reach the cloud before the page goes away.
    urgent = true;
    mark('shelf');
  });
  useStore.subscribe((state) => {
    if (state.kept === lastKept) return;
    lastKept = state.kept;
    if (!applying) mark('shelf');
  });
  useSettings.subscribe((state, previous) => {
    if (state.on === previous.on && state.all === previous.all && state.trains === previous.trains && state.world === previous.world && state.desk === previous.desk) {
      return;
    }
    if (!applying) mark('sound');
  });
  window.addEventListener('pagehide', () => {
    void flushToyCloud();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flushToyCloud();
  });
  void restoreFromCloud();
}
