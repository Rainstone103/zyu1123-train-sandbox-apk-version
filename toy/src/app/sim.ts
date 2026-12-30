import { type Presence, wayRound } from '../core/interlocking';
import { clamp } from '../core/math';
import { STAND_OFF } from '../core/signals';
import { ARRIVED, advance, drive, trackNeeded } from '../core/train';
import { toHold } from '../core/way';
import { kmhToModelSpeed, trainType } from '../data/trains';
import { type Train, powerOf, sim, trackOf } from './fleet';
import { closedNow } from './gatekeeper';
import { lookAhead, presenceFor, shownBy, whoGoesFirst } from './signalman';
import { useStore } from './store';

/** How far from the end of the track a train comes to a stand by itself, or from where it would be in the way of another. */
const CLEAR = 4;
/** A train that waits for another sets off again once it can go this far, and not for every bit that the other one moves on. */
const WORTH_IT = 24;
/** How much further than it needs to a train looks ahead. */
const FURTHER = 200;
/** With leave to pass a red signal no train goes faster than this many kilometres an hour. */
const CAUTIOUS = 45;
/** The signals and the level crossings follow the trains only so often: every so many seconds. */
const BLINK = 0.1;

/** How long it is since they were last seen to. */
let since = 0;

/** Advance all the trains by `dt` seconds. Returns whether any is on the move, or about to be. */
export function stepSim(dt: number): boolean {
  const { trains, topo } = useStore.getState();
  const present = new Map<number, Presence>();
  const note = (train: Train): void => {
    const moving = sim.get(train.id);
    // one that is alone is in nobody's way
    if (moving && (trains.length > 1 || topo.signals.length)) present.set(train.id, presenceFor(train, moving, useStore.getState()));
  };
  trains.forEach(note);

  let alive = false;
  for (const train of trains) {
    if (!step(train, [...present.values()].filter(({ id }) => id !== train.id), dt)) continue;
    // those after it have to reckon with where it is now
    note(train);
    alive = true;
  }

  since += dt;
  if (!alive || since >= BLINK) {
    since = 0;
    const s = useStore.getState();
    const [aspects, closed] = [shownBy([...present.values()], s), closedNow(s)];
    if (aspects !== s.aspects || closed !== s.closed) useStore.setState({ aspects, closed });
  }
  return alive;
}

/** Advance one train, keeping it out of what the others hold. Returns whether it is on the move, or about to be. */
function step(train: Train, others: Presence[], dt: number): boolean {
  const { id, spec, throttle, direction } = train;
  const moving = sim.get(id);
  if (!moving) return false;
  const s = useStore.getState();
  const heldBy = (by: number | null): void => {
    if ((s.waiting[id] ?? null) !== by) s.setWaiting(id, by);
  };
  const type = trainType(spec.type);
  const { top, ...temper } = powerOf(type);
  const wish = direction * throttle * top;
  const going = Math.sign(moving.v || wish) as 1 | 0 | -1;
  if (!going) {
    heldBy(null);
    return false;
  }
  // leave to pass a signal is for the way that it was given for
  if (wish * going < 0) moving.permit = null;

  const track = trackOf(s.topo, spec);
  const pace = Math.abs(moving.v);
  const freely = trackNeeded(pace, moving.a * going, temper, true);
  const look = () => {
    const now = useStore.getState();
    return lookAhead(train, moving, going, freely + FURTHER, others, now, whoGoesFirst(train, moving, going, others, now));
  };
  let way = look();
  let round = 0;
  if (way.red?.home && way.by) {
    const { id: signal } = way.red;
    const throws = wayRound(track, s.switches, signal, moving.at.length, others, s.held);
    if (throws) {
      s.applyThrows(throws);
      way = look();
      round = way.blocks.find(({ block }) => block.id === signal)?.at ?? 0;
    }
  }
  const { room, by } = way;
  // nobody else comes into what it holds already
  const held = Math.max(moving.claim * going, 0);
  const left = Math.max(room - CLEAR, Math.min(held, room));
  if (!pace && by !== null && left < WORTH_IT) {
    heldBy(by);
    return false;
  }

  const slow = moving.permit ? kmhToModelSpeed(CAUTIOUS, type.scale) : Infinity;
  const target = clamp(wish, -slow, slow);
  Object.assign(moving, drive(moving.v, moving.a, target, dt, temper, left));
  // It has always been able to stop before it got here, unless something changed all of a sudden.
  if (by !== null && Math.abs(moving.v * dt) >= room) moving.v = moving.a = 0;
  if (!moving.v) {
    moving.claim = 0;
    moving.cleared = [];
    if (left < ARRIVED && throttle > 0) {
      if (by === null) s.reachedEnd(id);
      else s.setWaiting(id, by); // even if that is known: now that it stands, nothing may be moving any more
    }
    return throttle > 0;
  }

  const moved = advance(track, useStore.getState().switches, moving.at, moving.v * dt);
  moving.at = moved.train;
  if (moved.throws.length) s.applyThrows(moved.throws);
  if (moved.blocked) {
    // the track was cut short under its nose
    Object.assign(moving, { v: 0, a: 0, claim: 0, cleared: [] });
    s.reachedEnd(id);
    return true;
  }
  const now = Math.abs(moving.v);
  const gone = now * dt;
  const needed = trackNeeded(now, moving.a * going, temper);
  // what it holds it keeps while it means to go on, or another one would slip in before it now and then
  const wanted = Math.max(gone + needed, WORTH_IT, wish * going >= now ? held : 0, round);
  const reach = Math.min(toHold(way, wanted), left);
  moving.claim = going * Math.max(reach - gone, 0);
  const { permit, cleared } = moving;
  if (permit) moving.permit = permit.left > gone ? { ...permit, left: permit.left - gone } : null;

  // the signals before the blocks that it holds have let it past, and see to it that the points in there lie the right way
  const past = way.blocks.filter(({ at }) => at > gone && at - STAND_OFF < reach).map(({ block }) => block);
  moving.cleared = past.map((block) => block.id);
  const throws = past.flatMap((block) => (cleared.includes(block.id) ? [] : block.throws));
  if (throws.length) s.applyThrows(throws);

  // It counts as held up from when it has to brake for the other one until nothing holds it back any more.
  const slowed = by !== null && wish * going > now && (left < needed || (left < freely && s.waiting[id] === by));
  heldBy(slowed ? by : null);
  return true;
}
