import { describe, expect, it } from 'vitest';
import { PIECES, getDef } from '../../core/pieces';
import { describePiece } from '../labels';
import { LYING, type Lying, SHELVES, bedOn, coloursOf, contents, slopes } from './shelves';

const beds = Object.keys(LYING) as Lying[];
/** Every part on a shelf, whatever its track is to lie on. */
const onShelf = (id: string) => {
  const shelf = SHELVES.find((s) => s.id === id)!;
  return [...new Set((shelf.beds ?? beds).flatMap((on) => contents(shelf, on).flatMap(({ parts }) => parts)))];
};

describe('the box of track', () => {
  it('has every part on one shelf, and only the usual ones on another as well', () => {
    const [usual, ...others] = SHELVES;
    const all = others.flatMap(({ id }) => onShelf(id));
    expect(new Set(all).size).toBe(all.length);
    // what differs from another only in its colour is chosen by that
    expect(all.flatMap(coloursOf).map(({ id }) => id).sort()).toEqual(PIECES.map(({ id }) => id).sort());
    for (const def of onShelf(usual.id)) expect(all, def.id).toContain(def);
  });

  it('never opens on an empty shelf, whatever was looked at before', () => {
    for (const shelf of SHELVES) {
      for (const on of beds) {
        const groups = contents(shelf, on);
        expect(groups.length, `${shelf.name} ${on}`).toBeGreaterThan(0);
        expect(bedOn(shelf, on) === null, shelf.name).toBe(!shelf.beds);
        if (shelf.beds?.includes(on)) expect(bedOn(shelf, on)).toBe(on);
      }
    }
  });

  it('offers a slope just where something can be laid on one', () => {
    const can = SHELVES.filter((shelf) => slopes(contents(shelf, 'wood'))).map(({ id }) => id);
    expect(can).toEqual(['usual', 'straight', 'curve', 'double']);
  });

  it('calls no two parts on a shelf the same', () => {
    for (const shelf of SHELVES) {
      for (const on of shelf.beds ?? (['wood'] as const)) {
        const names = contents(shelf, on).flatMap(({ parts }) => parts.map((def) => describePiece(def).name));
        expect(new Set(names).size, `${shelf.name}: ${names.join(', ')}`).toBe(names.length);
        for (const name of names) expect(name).not.toMatch(/undefined|NaN/);
      }
    }
  });

  it('gives the number of the real part, and a size where there is none', () => {
    expect(describePiece(getDef('C280-45'))).toMatchObject({ name: '曲线 R280 45°', detail: '1851', model: 'C280-45' });
    expect(describePiece(getDef('TB280-blue'))).toMatchObject({ name: '桁架桥 280', model: '3030' });
    expect(describePiece(getDef('TN280'))).toEqual({ name: '隧道 280', detail: '长 280 mm' });
    expect(describePiece(getDef('S280^-10')).name).toBe('直线 280（下坡 10 mm）');
  });
});
