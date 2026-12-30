import { pose } from '../math';
import { BLOCK, homes, offices, park, shops } from './blocks';
import { EAST, NORTH, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** Two tracks right round the table with a city inside, after the Yamanote line. */
export const city: Sample = {
  id: 'city',
  name: '都市双线环线',
  about: '外圈、内圈两条线绕着一座城，南北各有一座车站。山手线和京滨东北线一圈一列，对着跑。南站两头的渡线可以让车换圈。这两条线的信号也在驾驶台上，路边没有信号机。',

  build() {
    const track = new Track();
    const [out, inn] = [-527, -490];
    // the outer line, with the points of the two crossovers
    const o1 = track.split('L', pose(-840, out, EAST));
    const o2 = track.line(o1.on, 'S140 S280*4 S140');
    const o3 = track.merge('R', o2.end);
    const outer = track.line(o3.on, 'L317*2 S280 S140 L317*2 S280*6 L317*2 S280 S140 L317*2');
    // the inner one
    const i1 = track.line(pose(-840, inn, EAST), 'S140');
    const i2 = track.merge('L', i1.end);
    const i3 = track.line(i2.on, 'S280*4');
    const i4 = track.split('R', i3.end);
    const inner = track.line(i4.on, 'S140 L280*2 S280 S140 L280*2 S280*6 L280*2 S280 S140 L280*2');

    const stage = new Stage(track.pieces, 235);
    const long = spaced(-350, 350, 140);
    stage.platforms(long.map((x) => [x, out - 22]));
    stage.platforms(long.map((x) => [x, inn + 22]));
    stage.platforms(spaced(-210, 210, 140).map((x) => [x, -out + 22]));
    stage.platforms(spaced(-210, 210, 140).map((x) => [x, -inn - 22]));
    stage.put('station', pose(0, inn + 63, EAST), 0.5);
    stage.put('station', pose(0, -inn - 63, WEST), 0.5);

    // ---- streets
    const avenues = spaced(-3, 3, 1).map((i) => i * BLOCK);
    const streets = [-BLOCK, 0, BLOCK];
    for (const x of avenues) {
      stage.column('road-cross', x, streets, EAST);
      for (const y of [-227, -87, 87, 227]) stage.put('road', pose(x, y, NORTH));
    }
    for (const y of streets) {
      for (const x of avenues.slice(0, -1)) stage.row('road', [x + 87, x + 227], y, EAST);
    }
    stage.row('road', [-3 * BLOCK - 87, 3 * BLOCK + 87], 0, EAST);

    // ---- blocks between the streets
    const plan = [
      [homes, shops, offices, shops, offices, homes],
      [homes, park, shops, offices, shops, homes],
    ];
    plan.forEach((row, j) => row.forEach((fill, i) => fill(stage, (i - 2.5) * BLOCK, (j - 0.5) * BLOCK)));

    // ---- between the last streets and the railway
    for (const side of [-1, 1]) {
      stage.row('building', spaced(87, 577, 61).map((x) => side * x), -BLOCK - 42, EAST);
      stage.row('tower', spaced(100, 400, 75).map((x) => side * x), inn + 65, EAST);
      stage.row('house', spaced(470, 740, 54).map((x) => side * x), inn + 40, EAST);
      stage.row('building', spaced(87, 577, 61).map((x) => side * x), BLOCK + 42, WEST);
      stage.row('house', spaced(300, 840, 54).map((x) => side * x), -inn - 44, WEST);
      for (const y of spaced(-190, 190, 54)) if (Math.abs(y) > 40) stage.put('house', pose(side * (3 * BLOCK + 41), y, side > 0 ? NORTH : -NORTH));
      stage.woods([side * 1020, side * 1080], [-200, 200], 7, 0.2);
      for (const y of [-1, 1]) stage.woods([side * 700, side * 960], [y * 370, y * 440], 6, 0.2);
      for (const y of [-1, 1]) stage.woods([side * 1130, side * 1185], [y * 500, y * 585], 5, 0.3);
    }

    for (const run of [o2, outer]) stage.masts(run, 'right');
    for (const run of [i3, inner]) stage.masts(run, 'left');

    return {
      layout: stage.layout,
      trains: [
        // both at the near station. Trains keep to the left: clockwise on the outer line, the other way on the inner one
        { type: 'e235', livery: 'yamanote', cars: 6, at: placeOn(o2, 1, 161, true) },
        { type: 'e233', livery: 'keihin', cars: 6, at: placeOn(i3, 3, 120) },
      ],
    };
  },
};
