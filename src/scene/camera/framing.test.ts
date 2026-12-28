import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD, tableOf } from '../../core/board';
import { pose } from '../../core/math';
import { SAMPLES } from '../../core/samples';
import { areaOf, frameUp, landmarks, placesOf } from './framing';

const LENS = 18;
const VIEWS = { angled: new THREE.Vector3(0, 2500, 2780), top: new THREE.Vector3(0, 5500, 1) };
const WINDOWS = [
  [1500, 900],
  [1920, 970],
  [1280, 680],
  [1100, 1000],
] as const;

describe('framing the table', () => {
  for (const [width, height] of WINDOWS) {
    const areas = [
      { left: 20, top: 84, right: width - 20, bottom: height - 420 },
      { left: 20, top: 84, right: width - 372, bottom: height - 84 },
    ];
    for (const [name, direction] of Object.entries(VIEWS)) {
      it(`shows all of every sample from "${name}" in a window of ${width} by ${height}`, () => {
        for (const layout of [...SAMPLES.map((s) => s.build().layout), { board: BOARD, pieces: [], scenery: [] }, { board: tableOf(600, 450), pieces: [], scenery: [] }]) {
          const points = landmarks(layout);
          const { from, at } = frameUp(points, direction, LENS, width, height, areas);
          expect(Math.abs(at.y)).toBeLessThan(1e-9);
          const camera = new THREE.PerspectiveCamera(LENS, width / height, 40, 60000);
          camera.position.copy(from);
          camera.lookAt(at);
          camera.updateMatrixWorld();
          const seen = areaOf(points, camera, width, height);
          const fits = areas.filter(
            (a) => seen.left > a.left - 1 && seen.top > a.top - 1 && seen.right < a.right + 1 && seen.bottom < a.bottom + 1,
          );
          expect(fits.length).toBeGreaterThan(0);
          // and no smaller than it has to be: it fills the area one way or the other, unless the camera would have to come too near
          const fills = fits.some(
            (a) => seen.right - seen.left > a.right - a.left - 2 || seen.bottom - seen.top > a.bottom - a.top - 2,
          );
          expect(fills || from.distanceTo(at) < 1700.001).toBe(true);
        }
      });
    }
  }

  it('does not press its nose to a single piece of track', () => {
    const points = landmarks({ board: BOARD, pieces: [{ id: 'a', def: 'S70', pose: { x: 300, y: -200, z: 0, h: 0 } }], scenery: [] });
    const { from, at } = frameUp(points, VIEWS.angled, LENS, 1500, 900, [{ left: 20, top: 84, right: 1480, bottom: 594 }]);
    expect(from.distanceTo(at)).toBeCloseTo(1700, 6);
    expect(at.x).toBeCloseTo(335, 0);
  });
});

describe('framing something that is pointed out', () => {
  const [width, height] = [1440, 900];
  const area = { left: 458, top: 84, right: width - 22, bottom: height - 170 };
  /** Track on the ground and high up, all of it and a single piece. */
  const things = ['s280', 's70'].flatMap((name) =>
    [0, 55].map((z) => placesOf({ pieces: Array.from({ length: name === 's280' ? 5 : 1 }, (_, i) => ({ id: `${i}`, def: name.toUpperCase(), pose: pose(-700 + 280 * i, 400, 0, z) })) }, { pieces: ['0', '1', '2', '3', '4'], spots: [] })),
  );

  for (const [name, y] of Object.entries({ 'high up': 0.9, 'half way up': 0.5, 'low over the table': 0.12 })) {
    it(`finds it from ${name}, whichever way the table is turned`, () => {
      for (const points of things) {
        for (let turn = 0; turn < 360; turn += 15) {
          const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
          const flat = Math.sqrt(1 - y * y);
          const { from, at } = frameUp(points, new THREE.Vector3(sin * flat, y, cos * flat), LENS, width, height, [area], 1100);
          const camera = new THREE.PerspectiveCamera(LENS, width / height, 40, 60000);
          camera.position.copy(from);
          camera.lookAt(at);
          camera.updateMatrixWorld();
          const seen = areaOf(points, camera, width, height);
          expect(seen.left).toBeGreaterThan(area.left - 2);
          expect(seen.right).toBeLessThan(area.right + 2);
          expect(seen.top).toBeGreaterThan(area.top - 2);
          expect(seen.bottom).toBeLessThan(area.bottom + 2);
        }
      }
    });
  }
});

describe('what has to be in the picture for something to be pointed out', () => {
  const pieces = [{ id: 'a', def: 'S280', pose: pose(100, 200) }, { id: 'b', def: 'S140', pose: pose(-500, 0, 0, 55) }];
  const boxOf = (points: THREE.Vector3[]) => {
    const { min, max } = new THREE.Box3().setFromPoints(points);
    return [min.x, min.y, min.z, max.x, max.y, max.z].map((v) => Math.round(v) + 0);
  };

  it('is all of the pieces that it is about', () => {
    expect(boxOf(placesOf({ pieces }, { pieces: ['a'], spots: [] }))).toEqual([100, 0, -200, 380, 0, -200]);
    expect(boxOf(placesOf({ pieces }, { pieces: ['a', 'b'], spots: [] }))).toEqual([-500, 0, -200, 380, 55, 0]);
    expect(placesOf({ pieces }, { pieces: ['gone'], spots: [] })).toEqual([]);
  });

  it('is only the spot, or what would go there, if it is about that', () => {
    expect(boxOf(placesOf({ pieces }, { pieces: ['a'], spots: [pose(1000, 0)] }))).toEqual([940, 0, -60, 1060, 0, 60]);
    expect(boxOf(placesOf({ pieces }, { pieces: ['a'], spots: [], wanted: [{ def: 'S70', pose: pose(380, 200) }] }))).toEqual([380, 0, -200, 450, 0, -200]);
  });
});
