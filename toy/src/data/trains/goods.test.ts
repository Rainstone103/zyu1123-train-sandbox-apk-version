import { describe, expect, it } from 'vitest';
import { type Goods, TRAINS, exchanged, makeUpOf, resizedLoad, trainType, wagonOf, withWagon } from '.';

const HAULERS = TRAINS.flatMap((type) => (type.goods ? [{ type, goods: type.goods }] : []));
const { goods } = trainType('df4b') as { goods: Goods };
const wagon = (name: string) => goods.wagons.find((w) => w.name === name)!;
const way = (name: string) => goods.makeUps.find((w) => w.name === name)!;

describe('the wagons there are', () => {
  it('have models of their own, and names', () => {
    expect(HAULERS.map(({ type }) => type.id).sort()).toEqual(['dd51', 'df4b', 'ef210', 'hxd1', 'qj', 'ss1']);
    for (const { type, goods: { wagons } } of HAULERS) {
      const models = wagons.flatMap((w) => w.models);
      expect(new Set(models).size, type.id).toBe(models.length);
      expect(new Set(wagons.map(({ name }) => name)).size, type.id).toBe(wagons.length);
      for (const siding of ['货车', '军列']) expect(wagons.some((w) => w.siding === siding), type.id).toBe(true);
    }
  });

  it('make up trains of any length', () => {
    for (const { type, goods: { engine, makeUps, wagons } } of HAULERS) {
      expect(type.cars.min, type.id).toBe(engine.length);
      expect(new Set(makeUps.map(({ name }) => name)).size, type.id).toBe(makeUps.length);
      for (const { name, load } of makeUps) {
        for (let count = 0; count <= type.cars.max - engine.length; count++) {
          const models = load(count);
          expect(models, `${type.id} ${name}`).toHaveLength(count);
          // a van is only ever behind all the others
          models.forEach((model, i) => {
            const own = wagons.find((w) => w.models.includes(model));
            expect(own, `${type.id} ${name}: ${model}`).toBeDefined();
            if (own?.closes) expect(i, `${type.id} ${name}`).toBe(count - 1);
          });
          expect(type.units(engine.length + count, models)).toHaveLength(engine.length + count);
        }
      }
    }
  });

  it('are different in every kind of train', () => {
    for (const { type, goods: { engine, makeUps } } of HAULERS) {
      const loads = makeUps.map(({ load }) => load(type.cars.usual - engine.length));
      loads.forEach((load, i) => expect(makeUpOf(type.goods!, load), `${type.id} ${makeUps[i].name}`).toBe(makeUps[i]));
    }
  });

  it('meet half way between what each would leave to its own like', () => {
    const units = trainType('df4b').units(4, ['c80', 'tank', 'caboose']);
    const gap = (name: string) => wagon(name).shape.gap;
    expect(units.map((unit) => unit.gap)).toEqual([
      +((3.6 + gap('运煤专用敞车')) / 2).toFixed(3),
      +((gap('运煤专用敞车') + gap('轻油罐车')) / 2).toFixed(3),
      +((gap('轻油罐车') + gap('守车')) / 2).toFixed(3),
      gap('守车'),
    ]);
    // the van has its platform at the rear of the train
    expect(units.map(({ turned }) => !!turned)).toEqual([false, false, false, true]);
    expect(trainType('df4b').units(1, [])).toHaveLength(1);
  });
});

describe('making up a train', () => {
  it('puts a wagon at the end, but before the van', () => {
    expect(withWagon(goods, [], wagon('棚车'))).toEqual(['boxcar']);
    expect(withWagon(goods, ['tank'], wagon('棚车'))).toEqual(['tank', 'boxcar']);
    expect(withWagon(goods, ['tank', 'caboose'], wagon('棚车'))).toEqual(['tank', 'boxcar', 'caboose']);
    expect(withWagon(goods, ['tank', 'caboose'], wagon('守车'))).toEqual(['tank', 'caboose', 'caboose']);
  });

  it('takes the models of a kind by turns', () => {
    let load: string[] = [];
    for (let i = 0; i < 4; i++) load = withWagon(goods, load, wagon('煤炭漏斗车'));
    expect(load).toEqual(['hopper-blue', 'hopper-black', 'hopper-blue', 'hopper-black']);
    // another one of its own kind in its place is the other of the two
    expect(exchanged(['hopper-blue', 'hopper-blue', 'tank'], 0, wagon('煤炭漏斗车'))).toEqual(['hopper-black', 'hopper-blue', 'tank']);
  });

  it('changes one wagon and leaves the others alone', () => {
    expect(exchanged(['tank', 'boxcar', 'gondola'], 1, wagon('坦克与吉普'))).toEqual(['tank', 'army-tank', 'gondola']);
  });

  it('knows a train that is made up in one of the usual ways', () => {
    expect(makeUpOf(goods, way('军列').load(6))?.name).toBe('军列');
    expect(makeUpOf(goods, ['boxcar', 'army-tank', 'c80'])).toBeUndefined();
  });
});

describe('a longer or a shorter train', () => {
  it('goes on as it was made up', () => {
    expect(resizedLoad(goods, way('军列').load(3), 6)).toEqual(way('军列').load(6));
    expect(resizedLoad(goods, way('石油列车').load(5), 2)).toEqual(['tank', 'tank']);
    // with nothing behind the engine there is nothing to go by
    expect(resizedLoad(goods, [], 3)).toEqual(goods.makeUps[0].load(3));
  });

  it('has more of the last kind, or fewer at its end, if somebody made it up', () => {
    const own = ['boxcar', 'army-tank', 'hopper-blue', 'caboose'];
    expect(resizedLoad(goods, own, 6)).toEqual(['boxcar', 'army-tank', 'hopper-blue', 'hopper-black', 'hopper-blue', 'caboose']);
    expect(resizedLoad(goods, own, 2)).toEqual(['boxcar', 'caboose']);
    expect(resizedLoad(goods, own, 1)).toEqual(['boxcar']);
    expect(resizedLoad(goods, own, 0)).toEqual([]);
    expect(resizedLoad(goods, ['c80', 'army-coach'], 4)).toEqual(['c80', 'army-coach', 'army-coach', 'army-coach']);
    for (const model of resizedLoad(goods, own, 11)) expect(wagonOf(goods, model)).toBeDefined();
  });
});
