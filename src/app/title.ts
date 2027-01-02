import type { Air } from '../core/air';
import { useAir, differentAir } from './air';
import { type SaveData } from '../core/save';
import { type Sample, SAMPLES, laidOut } from '../core/samples';
import { type Moving, sim, topSpeedOf } from './fleet';
import { runSim } from './sim';
import { quietSounds } from '../sound';
import { pauseAutosave } from './store/autosave';
import { saveOf, tableFrom } from './store/saved';
import { type Table, setTable } from './store/table';
import { useStore } from './store';
import type { Mode, Origin, Seat } from './store/state';
import { hasPlayed } from './firstRun';

/** What the title page came from: the real table, kept aside while samples are shown in its place. */
let kept: { data: SaveData; mode: Mode; origin: Origin | null } | null = null;
/** Whether a title sample is on the table. */
let active = false;
/** Which sample is on the table now, so the next one is another. */
let current = '';
/** The next sample, built before it is shown. */
let pending: { sample: Sample; table: Table; moving: [number, Moving][]; chosen: number | null; seat: Seat; air: Air | null } | null = null;
/** The title wallpaper fixes its running viewpoint instead of taking the title page's random one. */
let fixedSeat: Seat | null = null;

/** The title scene runs at 0.95 speed, while the trains are at full throttle. */
export const titleTimeScale = (): number => (active ? 0.95 : 1);

/** The wallpaper is scene-only, so it has no title choices to leave room for. */
const wallpaperScene = new URLSearchParams(location.search).has('wallpaper');

/** The viewpoint the live wallpaper should keep while it cycles samples. */
export function setTitleSeat(seat: Seat | null): void {
  fixedSeat = seat;
}

/** While the title scene plays, the view is shifted a little to the left, away from the choices on the right. */
export const titleViewOffset = (): number => (active && !wallpaperScene ? 0.05 : 0);

/** The title sample is already set up with its train and its seat, so the camera needs no flight. */
export const titleSnap = (): boolean => active;

/** Another official layout, with all its trains and where they stand, but not applied yet. */
function buildSample(sample: Sample, chosenAir?: Air): typeof pending {
  const backup = [...sim];
  const table = setTable(sample);
  const moving = [...sim];
  // The simulation on the title page must go on while the next sample is made.
  sim.clear();
  for (const [id, at] of backup) sim.set(id, at);
  const trains = table.trains.map((train) => {
    const wanted = 80 + Math.random() * 40;
    // target speed = top speed * power / 100; keep the power as a whole percent
    const power = Math.min(100, Math.round((wanted / Math.max(1, topSpeedOf(train.spec))) * 100));
    return { ...train, throttle: power / 100 };
  });
  const chosen = trains.length ? trains[Math.floor(Math.random() * trains.length)].id : table.chosen;
  const seat = fixedSeat ?? (Math.random() < 0.5 ? 'cab' : 'beside');
  // The title page varies its weather and hour; the live wallpaper keeps the one that was chosen.
  const air = chosenAir ?? (wallpaperScene ? null : differentAir(useAir.getState()));
  return { sample, table: { ...table, trains }, moving, chosen, seat, air };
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
  // Only this title scene's copy; the table's own weather, in the main page, is never touched.
  if (next.air) useAir.setState(next.air);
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
  // Start each title cut a random half-second to eight seconds into its run.
  runSim(Math.random() * 8);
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
  showSample(pending!);
}

/** Build the next sample seven seconds before it is needed, so the change itself is instant. */
export function prepareNextTitleDemo(): void {
  if (!active || pending) return;
  pending = buildSample(chooseSample());
}

/** Change only the weather and the hour of this title scene, keeping the sample. */
export function setTitleAir(air: Air): void {
  if (wallpaperScene) return;
  useAir.setState(air);
}

/** Put a named official sample on this title scene (used by the preloaded iframe scenes), with the weather chosen for it. */
export function loadTitleSample(id: string, air?: Air): void {
  if (!active) return;
  const sample = SAMPLES.find((one) => one.id === id);
  if (!sample) return;
  pending = buildSample(sample, air);
  showSample(pending!);
}

/** Another sample, with the same rules, for the next twenty seconds. */
export function nextTitleDemo(): void {
  if (!active) return;
  if (!pending) pending = buildSample(chooseSample());
  showSample(pending!);
}

/** Put the real table back, ready to go on from where it was. */
function restore(): void {
  if (!kept) return;
  pending = null;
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
  quietSounds(false);
  pauseAutosave(false);
}

/** Begin with an empty table, keeping the old one in the layouts. The very first time, start with the default example instead. */
export function newSandbox(): void {
  restore();
  if (!hasPlayed()) {
    const sample = SAMPLES[0];
    const table = setTable(sample);
    const before = useStore.getState();
    useStore.setState({
      ...table,
      mode: 'run',
      origin: { id: sample.id, layout: table.layout },
      seat: 'table',
      admiring: false,
      drawer: null,
      shown: null,
      naming: null,
      placingTrain: false,
      adding: false,
      carrying: null,
      ghost: null,
      prop: null,
      selected: null,
      hovered: null,
      waiting: {},
      aspects: {},
      closed: [],
      past: [],
      future: [],
      view: { preset: 'angled', nonce: before.view.nonce + 1 },
      toast: null,
    });
  } else {
    const table = useStore.getState();
    table.clearTable();
    table.setMode('build');
  }
  kept = null;
  active = false;
  pending = null;
  quietSounds(false);
  pauseAutosave(false);
}
