import { type SaveData } from '../core/save';
import { SAMPLES, laidOut } from '../core/samples';
import { pauseAutosave } from './store/autosave';
import { saveOf, tableFrom } from './store/saved';
import { setTable } from './store/table';
import { useStore } from './store';
import type { Mode, Origin } from './store/state';

/** What the title page came from: the real table, kept aside while samples are shown in its place. */
let kept: { data: SaveData; mode: Mode; origin: Origin | null } | null = null;
/** Whether a title sample is on the table. */
let active = false;
/** Which sample is on the table now, so the next one is another. */
let current = '';

/** The title scene runs in slow motion, like a film, while the trains are at full throttle. */
export const titleTimeScale = (): number => (active ? 0.35 : 1);

/** While the title scene plays, the view is shifted a little to the left, away from the choices on the right. */
export const titleViewOffset = (): number => (active ? 0.05 : 0);

/** Show one official layout with all its trains at full throttle, and look out of one of them at random. */
function loadSample(): void {
  const candidates = SAMPLES.filter((sample) => sample.id !== current);
  const pool = candidates.length ? candidates : SAMPLES;
  let sample = pool[Math.floor(Math.random() * pool.length)];
  for (let tries = 0; tries < pool.length && !laidOut(sample).trains.length; tries++) {
    sample = pool[(pool.indexOf(sample) + 1) % pool.length];
  }
  current = sample.id;
  const table = setTable(sample);
  const trains = table.trains.map((train) => ({ ...train, throttle: 1 }));
  const chosen = trains.length ? trains[Math.floor(Math.random() * trains.length)].id : table.chosen;
  // Now looking out of the cab, now following the train from beside it; both are at a fixed angle.
  const seat = Math.random() < 0.5 ? 'cab' : 'beside';
  const before = useStore.getState();
  useStore.setState({
    ...table,
    trains,
    chosen,
    mode: 'run',
    seat,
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
    view: { preset: 'angled', nonce: before.view.nonce + 1 },
    toast: null,
  });
}

/** Start the title page. The real table is read now and is not written over while the samples play. */
export function startTitleDemo(): void {
  if (active) return;
  const s = useStore.getState();
  kept = { data: saveOf(s), mode: s.mode, origin: s.origin };
  active = true;
  pauseAutosave(true);
  loadSample();
}

/** Another sample, with the same rules, for the next ten seconds. */
export function nextTitleDemo(): void {
  if (active) loadSample();
}

/** Put the real table back, ready to go on from where it was. */
function restore(): void {
  if (!kept) return;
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
  pauseAutosave(false);
}
