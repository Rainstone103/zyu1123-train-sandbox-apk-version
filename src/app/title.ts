import { type SaveData } from '../core/save';
import { type Sample, SAMPLES, laidOut } from '../core/samples';
import { type Moving, sim } from './fleet';
import { quietSounds } from '../sound';
import { pauseAutosave } from './store/autosave';
import { saveOf, tableFrom } from './store/saved';
import { type Table, setTable } from './store/table';
import { useStore } from './store';
import type { Mode, Origin } from './store/state';

/** What the title page came from: the real table, kept aside while samples are shown in its place. */
let kept: { data: SaveData; mode: Mode; origin: Origin | null } | null = null;
/** Whether a title sample is on the table. */
let active = false;
/** Which sample is on the table now, so the next one is another. */
let current = '';
/** The first sample is made now but shown only after the room has been prepared. */
const WARMUP = 5000;
let warmUntil = 0;
/** The next sample, built four seconds before it is shown. */
let pending: { sample: Sample; table: Table; moving: [number, Moving][]; chosen: number | null; seat: 'cab' | 'beside' } | null = null;

/** The title scene runs in slow motion, like a film, while the trains are at full throttle. */
export const titleTimeScale = (): number => (active ? 0.35 : 1);

/** While the title scene plays, the view is shifted a little to the left, away from the choices on the right. */
export const titleViewOffset = (): number => (active ? 0.05 : 0);

/** The title sample is already set up with its train and its seat, so the camera needs no flight. */
export const titleSnap = (): boolean => active;

/** How much of the five seconds for the first sample is left to pass. */
export const titleWarmupLeft = (): number => (active ? Math.max(0, warmUntil - performance.now()) : 0);

/** Show the first sample once the five seconds are over. */
export function finishTitleWarmup(): void {
  if (!active) return;
  warmUntil = 0;
  if (pending) showSample(pending);
}

/** Another official layout, with all its trains and where they stand, but not applied yet. */
function buildSample(sample: Sample): typeof pending {
  const backup = [...sim];
  const table = setTable(sample);
  const moving = [...sim];
  // The simulation on the title page must go on while the next sample is made.
  sim.clear();
  for (const [id, at] of backup) sim.set(id, at);
  const trains = table.trains.map((train) => ({ ...train, throttle: 1 }));
  const chosen = trains.length ? trains[Math.floor(Math.random() * trains.length)].id : table.chosen;
  const seat = Math.random() < 0.5 ? 'cab' : 'beside';
  return { sample, table: { ...table, trains }, moving, chosen, seat };
}

/** Pick an official layout that has trains, different from the one that is showing. */
function chooseSample(): Sample {
  const candidates = SAMPLES.filter((sample) => sample.id !== current);
  const pool = candidates.length ? candidates : SAMPLES;
  let sample = pool[Math.floor(Math.random() * pool.length)];
  for (let tries = 0; tries < pool.length && !laidOut(sample).trains.length; tries++) {
    sample = pool[(pool.indexOf(sample) + 1) % pool.length];
  }
  return sample;
}

/** Put a prepared sample on the title table. */
function showSample(next: NonNullable<typeof pending>): void {
  pending = null;
  sim.clear();
  for (const [id, at] of next.moving) sim.set(id, at);
  current = next.sample.id;
  useStore.setState({
    ...next.table,
    chosen: next.chosen,
    mode: 'run',
    seat: next.seat,
    admiring: false,
    drawer: null,
    shown: null,
    waiting: {},
    placingTrain: false,
    adding: false,
    carrying: null,
    ghost: null,
    prop: null,
    selected: null,
    hovered: null,
    tool: { type: 'select' },
    origin: null,
    aspects: {},
    closed: [],
    past: [],
    future: [],
    toast: null,
  });
}

/** Start the title page. The real table is read now and is not written over while the samples play. */
export function startTitleDemo(): void {
  if (active) return;
  const s = useStore.getState();
  kept = { data: saveOf(s), mode: s.mode, origin: s.origin };
  active = true;
  quietSounds(true);
  pauseAutosave(true);
  pending = buildSample(chooseSample());
  warmUntil = performance.now() + WARMUP;
}

/** Build the next sample seven seconds before it is needed, so the change itself is instant. */
export function prepareNextTitleDemo(): void {
  if (!active || pending) return;
  pending = buildSample(chooseSample());
}

/** Another sample, with the same rules, for the next fifteen seconds. */
export function nextTitleDemo(): void {
  if (!active) return;
  if (!pending) pending = buildSample(chooseSample());
  showSample(pending!);
}

/** Put the real table back, ready to go on from where it was. */
function restore(): void {
  if (!kept) return;
  pending = null;
  warmUntil = 0;
  const { data, mode, origin } = kept;
  const table = tableFrom(data);
  const before = useStore.getState();
  useStore.setState({
    ...table,
    mode,
    origin,
    seat: 'table',
    admiring: false,
    drawer: null,
    shown: null,
    waiting: {},
    placingTrain: false,
    adding: false,
    carrying: null,
    ghost: null,
    prop: null,
    selected: null,
    hovered: null,
    tool: { type: 'select' },
    aspects: {},
    closed: [],
    past: [],
    future: [],
    view: { preset: 'angled', nonce: before.view.nonce + 1 },
    toast: null,
  });
}

/** Continue the cached table. */
export function continueSandbox(): void {
  restore();
  kept = null;
  active = false;
  pending = null;
  warmUntil = 0;
  quietSounds(false);
  pauseAutosave(false);
}

/** Begin with an empty table, keeping the old one in the layouts. */
export function newSandbox(): void {
  restore();
  const table = useStore.getState();
  table.clearTable();
  table.setMode('build');
  kept = null;
  active = false;
  pending = null;
  warmUntil = 0;
  quietSounds(false);
  pauseAutosave(false);
}
