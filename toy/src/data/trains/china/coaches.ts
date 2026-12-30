import { type Unit, turnRound } from '../kinds';

/** What the locomotives of China pull. Lengths are those of the bodies; the gaps are what the couplers leave between them. */
type Shape = Omit<Unit, 'model'> & { gap: number };

/** Coaches: class 22, class 25 with its 25.5 m, and the shorter car of that class that has the generators in it. */
const COACHES: Record<string, Shape> = {
  22: { length: 147.5, width: 19.4, insets: [20.6, 20.6], gap: 5.9 },
  25: { length: 159.4, width: 19.4, insets: [23.45, 23.45], gap: 6.7 },
  power: { length: 137.6, width: 19.4, insets: [20.5, 20.5], gap: 6.7 },
};

/** Vehicles in the order that they run in. The number says which of them come first where there is only room for a few. */
type Order = readonly (readonly [kind: string, rank: number])[];
const picked = (order: Order, count: number): string[] => order.filter(([, rank]) => rank <= count).map(([kind]) => kind);

/** An engine and what it pulls. `gap` is what two such engines would leave between them: any two vehicles meet half way. */
const coupled = (engine: Unit[], gap: number, load: Unit[]): Unit[] =>
  load.length ? [...engine.slice(0, -1), { ...engine[engine.length - 1], gap: (gap + load[0].gap!) / 2 }, ...load] : engine;

/** Coaches of class 22 or 25 behind an engine, by what is in them. The last one shows its lamps. */
export const withCoaches = (engine: Unit[], gap: number, klass: 22 | 25, order: Order) => (count: number): Unit[] =>
  coupled(engine, gap, picked(order, count - engine.length).map((kind, i, all): Unit => {
    const shape = COACHES[kind === 'power' ? kind : klass];
    return i === all.length - 1 ? turnRound({ model: `${kind}-last`, ...shape }) : { model: kind, ...shape };
  }));
