import { type Berth, findBerth, standsClear } from '../../../core/berth';
import { clamp } from '../../../core/math';
import { getDef } from '../../../core/pieces';
import { hasTrack } from '../../../core/signals';
import { inTheWay } from '../../../core/traffic';
import { frontPoint, neighbour, placeTrain, turnedRound } from '../../../core/train';
import { wayAhead } from '../../../core/way';
import { trainType } from '../../../data/trains';
import { MOST_TRAINS, type Train, type TrainSpec, freeNumber, leastRadius, normalSpec, othersThan, resized, shorter, sim, standing, trackOf, trainLength, withLoad } from '../../fleet';
import { dropCursor } from '../cursor';
import { isNews, letOnePast, tooLateToStop } from '../../signalman';
import { type Slice, chosenTrain, specAtHand } from '../state';
import { EMPTY_HANDS, called, takeOff, toast, tooLateFor, trainOver, withThrows } from '../table';

/** What is done with the trains and the points. */

/** Why a type of train cannot be where there is nothing but curves too tight for it. */
const tooTightFor = (spec: TrainSpec): string => `这里的弯太急，${trainType(spec.type).name}要半径 ${leastRadius(spec)} mm 以上的弯才过得去`;

export const driving: Slice<
  | 'toggleSwitch' | 'applyThrows' | 'toggleSignal' | 'chooseTrain' | 'setThrottle' | 'setDirection' | 'setCars' | 'setLoad' | 'setLivery' | 'setTrainType'
  | 'beginPlacingTrain' | 'putTrain' | 'turnTrain' | 'removeTrain' | 'addTrain' | 'stopAll' | 'reachedEnd' | 'setWaiting'
> = (set, get) => {
  /** Change something about the chosen train. */
  const adjust = (changes: Partial<Train>): void =>
    set((s) => ({ trains: s.trains.map((t) => (t.id === s.chosen ? { ...t, ...changes } : t)) }));

  /** Put a train down, a new one or one that was somewhere else, and take its controls. It stands still there. */
  const putDown = (train: Train, { train: at, throws }: Pick<Berth, 'train' | 'throws'>): void => {
    sim.set(train.id, standing(at));
    set((s) => ({
      trains: [...s.trains.filter(({ id }) => id !== train.id), { ...train, throttle: 0 }].sort((a, b) => a.id - b.id),
      chosen: train.id,
      switches: withThrows(s.switches, throws),
      placingTrain: false,
    }));
  };

  /** Give the train at hand other vehicles. Its front stays where it is, and its rear grows or shrinks. */
  const reform = (spec: TrainSpec): void => {
    const s = get();
    const own = chosenTrain(s);
    const moving = own && sim.get(own.id);
    if (!own || !moving) {
      set({ boxed: spec });
      return;
    }
    const track = trackOf(s.topo, spec);
    const [front, length] = [frontPoint(s.topo, moving.at), trainLength(spec)];
    const placed = placeTrain(track, s.switches, front, length);
    if (!placed) {
      const tight = leastRadius(spec) > leastRadius(own.spec) && placeTrain(s.topo, s.switches, front, length);
      s.notify(tight ? tooTightFor(spec) : '轨道不够长，挂不上更多车厢');
      return;
    }
    const others = othersThan(own.id, s).map((o) => o.hold);
    const by = inTheWay(s.topo, placed.train, others);
    // running backwards it has the new car ahead of it, and must still be able to stop
    const needed = moving.claim < 0 ? -moving.claim : 0;
    const way = needed ? wayAhead(track, s.switches, placed.train, -1, needed, others) : null;
    if (by !== null || (way && way.room < needed)) {
      const near = by ?? way?.by;
      s.notify(near ? `${near} 号车离得太近，挂不上更多车厢` : '轨道不够长，挂不上更多车厢');
      return;
    }
    moving.at = placed.train;
    adjust({ spec });
    if (placed.throws.length) s.applyThrows(placed.throws);
  };

  return {
    toggleSwitch: (id) => {
      const s = get();
      const piece = s.topo.pieces.get(id);
      const states = piece && getDef(piece.def).states;
      if (!states) return;
      const over = trainOver(id);
      if (over) {
        s.notify(`${called(over, s)}正压在这组道岔上，等它过去再扳`);
        return;
      }
      const switches = { ...s.switches, [id]: ((s.switches[id] ?? 0) + 1) % states.length };
      const late = tooLateFor({ ...s, switches });
      if (late) {
        s.notify(`${called(late, s)}正往这里开，来不及停，等它过去再扳`);
        return;
      }
      set({ switches });
    },

    applyThrows: (throws) => set((s) => ({ switches: withThrows(s.switches, throws) })),

    toggleSignal: (id) => {
      const s = get();
      if (!hasTrack(s.topo, id)) {
        s.notify('这架信号机旁边没有轨道了，不起作用');
        return;
      }
      const released = s.held.includes(id);
      set({ held: released ? s.held.filter((other) => other !== id) : [...s.held, id] });
      const late = released ? undefined : tooLateToStop(s, id);
      if (late) s.notify(`${called(late, s)}已经来不及停了，放它过去，后面来的车再停`);
    },

    chooseTrain: (id) => {
      const s = get();
      if (id !== s.chosen && s.trains.some((t) => t.id === id)) set({ chosen: id, placingTrain: false });
    },

    setThrottle: (value) => {
      const throttle = clamp(Math.round(value * 100) / 100, 0, 1);
      const own = chosenTrain(get());
      if (own && own.throttle !== throttle) adjust({ throttle });
    },

    setDirection: (direction) => {
      if (chosenTrain(get())?.direction !== direction) adjust({ direction });
    },

    setCars: (count) => {
      const spec = specAtHand(get());
      const { min, max, step = 1 } = trainType(spec.type).cars;
      const cars = clamp(min + Math.round((count - min) / step) * step, min, max);
      if (cars !== spec.cars) reform(resized(spec, cars));
    },

    setLoad: (load) => {
      const s = get();
      const spec = specAtHand(s);
      const { goods, cars } = trainType(spec.type);
      if (!goods || load.join() === spec.load?.join()) return;
      const next = withLoad(spec, load);
      if (next.cars > cars.max) s.notify(`一列最多 ${cars.max} 节，挂不下了`);
      else reform(next);
    },

    setLivery: (id) => {
      const s = get();
      const spec = normalSpec({ ...specAtHand(s), livery: id });
      if (chosenTrain(s)) adjust({ spec });
      else set({ boxed: spec });
    },

    setTrainType: (id) => {
      const s = get();
      if (id === specAtHand(s).type) return;
      const usual = normalSpec({ type: id, livery: '', cars: 0 });
      const own = chosenTrain(s);
      const moving = own && sim.get(own.id);
      if (!own || !moving) {
        set({ boxed: usual });
        return;
      }
      // it takes the place of the chosen one, shortened if there is not room for all of it
      const at = frontPoint(s.topo, moving.at);
      const others = othersThan(own.id, s).map((o) => o.hold);
      const fitting = shorter(usual).flatMap((spec) => {
        const placed = placeTrain(trackOf(s.topo, spec), s.switches, at, trainLength(spec));
        return placed && inTheWay(s.topo, placed.train, others) === null ? [{ spec, placed }] : [];
      });
      // it does not stick out of a siding either if the other did not
      const clear = standsClear(s.topo, s.switches, moving.at)
        ? fitting.find(({ placed }) => standsClear(s.topo, s.switches, placed.train))
        : undefined;
      const best = clear ?? fitting[0];
      if (best) putDown({ ...own, spec: best.spec }, best.placed);
      else if (leastRadius(usual) > leastRadius(own.spec) && placeTrain(s.topo, s.switches, at, trainLength(usual))) s.notify(tooTightFor(usual));
      else s.notify('这里的地方不够，换不成这种车');
    },

    beginPlacingTrain: () => {
      dropCursor();
      if (!get().layout.pieces.length) {
        get().notify('桌面上还没有轨道，先铺一段再放车');
        return;
      }
      // the drawer would be in the way of the track that has to be clicked, and so would the view from the train
      set({ mode: 'run', seat: 'table', drawer: null, ...EMPTY_HANDS, placingTrain: true });
    },

    putTrain: (at) => {
      const s = get();
      const own = chosenTrain(s) ?? { id: 1, spec: s.boxed, throttle: 0, direction: 1 };
      const berth = findBerth(trackOf(s.topo, own.spec), s.switches, trainLength(own.spec), othersThan(own.id, s), { near: at });
      if (berth === 'tight') s.notify(tooTightFor(own.spec));
      else if (berth === 'short') s.notify('这里的轨道不够长，放不下整列车');
      else if (berth === 'taken') s.notify('这里有别的车，放不下');
      else putDown(own, berth);
    },

    turnTrain: () => {
      const s = get();
      const own = chosenTrain(s);
      const moving = own && sim.get(own.id);
      if (own && moving) putDown(own, { train: turnedRound(s.topo, moving.at), throws: [] });
    },

    removeTrain: (id) => {
      const s = get();
      const gone = id ?? s.chosen;
      if (gone !== null) set({ ...takeOff([gone], s), placingTrain: false });
    },

    addTrain: (typeId) => {
      const s = get();
      const id = freeNumber(s.trains);
      if (id === null) {
        s.notify(`桌上最多放 ${MOST_TRAINS} 列车，先收回一列再加`);
        return;
      }
      if (!s.layout.pieces.length) {
        s.notify('桌面上还没有轨道，先铺一段再放车');
        return;
      }
      // another one of a type that is there already comes in other colours, if it has any
      const { id: type, liveries } = trainType(typeId);
      const worn = s.trains.filter(({ spec }) => spec.type === type).map(({ spec }) => spec.livery);
      const livery = (liveries.find((l) => !worn.includes(l.id)) ?? liveries[0]).id;
      const others = othersThan(undefined, s);
      let second: { spec: TrainSpec; berth: Berth } | null = null;
      let tight = false;
      for (const spec of shorter(normalSpec({ type, livery, cars: 0 }))) {
        const berth = findBerth(trackOf(s.topo, spec), s.switches, trainLength(spec), others, { scenery: s.layout.scenery });
        tight = berth === 'tight';
        if (typeof berth === 'string') continue;
        second ??= { spec, berth };
        if (!berth.clear) continue;
        second = { spec, berth };
        break;
      }
      if (!second) {
        s.notify(tight ? tooTightFor(normalSpec({ type, livery, cars: 0 })) : s.trains.length ? '轨道上腾不出地方了，先收回一列再加' : '轨道太短，放不下这种车');
        return;
      }
      putDown({ id, spec: second.spec, throttle: 0, direction: 1 }, second.berth);
      set({ adding: false });
    },

    stopAll: () => set((s) => ({ trains: s.trains.map((t) => (t.throttle ? { ...t, throttle: 0 } : t)) })),

    reachedEnd: (id) =>
      set((s) => {
        const at = sim.get(id)?.at;
        const forwards = s.trains.find((t) => t.id === id)?.direction !== -1;
        // if the track does go on there, it is a curve that the train cannot take
        const more = at && neighbour(s.topo, s.switches, forwards ? at.route[at.route.length - 1] : at.route[0], forwards ? 'front' : 'rear');
        return {
          trains: s.trains.map((t) => (t.id === id ? { ...t, throttle: 0 } : t)),
          toast: toast(`${s.trains.length > 1 ? `${id} 号车` : ''}前面${more ? '的弯太急，过不去' : '没有轨道了'}，已自动停车`),
        };
      }),

    setWaiting: (id, by) => {
      const { [id]: _, ...rest } = get().waiting;
      const waiting: Record<number, number> = by === null ? rest : { ...rest, [id]: by };
      set({ waiting });
      if (!by) return;
      // does the one it waits for wait for this one in turn, or for others that do?
      const circle = [id];
      for (let next = by; next && !circle.includes(next); next = waiting[next]) circle.push(next);
      if (waiting[circle.at(-1)!] !== id || circle.some((n) => sim.get(n)?.v || sim.get(n)?.after)) return;
      const s = get();
      const past = letOnePast(circle, s);
      if (past === null) {
        const who = circle.length === 2 ? `${Math.min(id, by)} 号车和 ${Math.max(id, by)} 号车` : '这几列车';
        s.notify(`${who}互相挡住了，让其中一列后退`);
      } else if (isNews(s)) {
        s.notify(`信号机太少，几列车都在等红灯：让 ${past} 号车慢慢越过去。再加几架就不用等了`, true);
      }
    },
  };
};
