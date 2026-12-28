import { describe, expect, it } from 'vitest';
import { getDef, tightestOf } from '../core/pieces';
import { SAMPLES } from '../core/samples';
import { TRAINS } from '../data/trains';
import { leastRadius, normalSpec, shorter } from './fleet';

const least = (type: string, cars?: number) => leastRadius({ type, livery: '', cars: cars ?? TRAINS.find(({ id }) => id === type)!.cars.usual });

describe('the tightest curve of a train', () => {
  it('is that which the makers of models allow it', () => {
    // short cars go round the small curves, coaches of 20 m round 140, and those of the fast lines need real ones
    expect(least('enoden300')).toBe(103);
    expect(least('metro1000')).toBe(103);
    expect(least('103')).toBe(140);
    expect(least('d51')).toBe(140);
    for (const type of ['e5', 'n700', 's500', 'cr400af', 'crh2a']) expect(least(type), type).toBe(243);
  });

  it('lets every one of them round the usual curves, however long it is', () => {
    for (const { id, cars } of TRAINS) {
      for (const count of [cars.min, cars.max]) expect(least(id, count), id).toBeLessThanOrEqual(280);
    }
  });

  it('is no less usual for one with any other wagons', () => {
    for (const { id, goods } of TRAINS) {
      for (const { models } of goods?.wagons ?? []) {
        for (const model of models) expect(leastRadius(normalSpec({ type: id, livery: '', cars: 0, load: [model, model, model] })), `${model} behind ${id}`).toBeLessThanOrEqual(177);
      }
    }
  });

  it('is on the table of every sample for the trains that come with it', () => {
    for (const { id, build } of SAMPLES) {
      const { layout, trains } = build();
      const tightest = Math.min(...layout.pieces.map(({ def }) => tightestOf(getDef(def))));
      // a yard may have a tight set of points that some of them never use, but no table is all too tight for one of its own
      for (const { type, cars } of trains) expect(least(type, cars), `${type} on ${id}`).toBeLessThanOrEqual(Math.max(tightest, 280));
    }
  });
});

describe('what a train is asked to be', () => {
  it('comes with wagons if it hauls goods, and with as many as it has been given', () => {
    expect(normalSpec({ type: 'df4b', livery: '', cars: 0 })).toMatchObject({ cars: 7, load: expect.objectContaining({ length: 6 }) });
    // a table from before there was a choice says only how many there are
    expect(normalSpec({ type: 'df4b', livery: '', cars: 4 })).toMatchObject({ cars: 4, load: expect.objectContaining({ length: 3 }) });
    expect(normalSpec({ type: 'df4b', livery: '', cars: 4, load: ['tank', 'zeppelin', 'army-tank'] })).toMatchObject({ cars: 3, load: ['tank', 'army-tank'] });
    expect(normalSpec({ type: 'df4b', livery: '', cars: 1, load: Array.from({ length: 40 }, () => 'tank') })).toMatchObject({ cars: 12 });
    expect(normalSpec({ type: 'df4b', livery: '', cars: 5, load: [] })).toMatchObject({ cars: 1, load: [] });
    expect(normalSpec({ type: 'e5', livery: '', cars: 0, load: ['tank'] })).not.toHaveProperty('load');
  });

  it('keeps its wagons when it has to be shorter', () => {
    const spec = normalSpec({ type: 'qj', livery: '', cars: 0, load: ['tank', 'army-tank', 'caboose'] });
    expect(shorter(spec).map(({ load }) => load)).toEqual([['tank', 'army-tank', 'caboose'], ['tank', 'caboose'], ['tank'], []]);
  });
});
