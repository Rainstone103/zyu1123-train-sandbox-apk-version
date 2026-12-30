import { pose } from '../math';
import { EAST, NORTH, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** A great oval of 541 mm curves round a plain of rice fields, with a station on the near side. */
export const shinkansen: Sample = {
  id: 'shinkansen',
  name: '新干线大环线',
  about: '全桌最大的弯，半径 541 毫米，长鼻子也转得舒展。やまびこ停在站内的越行线上，等はやぶさ先过。环线里是大片水田。路边没有信号机：真的新干线跑得太快，信号都显示在驾驶台上。',

  build() {
    const track = new Track();
    const west = track.split('L', pose(-560, -541, EAST));
    const main = track.line(west.on, 'S280*3');
    const east = track.merge('R', main.end);
    const back = track.line(east.on, 'L541*12 S280*4 L541*12');
    const loop = track.line(west.off, 'R541 S280*2 R541');

    const stage = new Stage(track.pieces, 5);
    const loopY = loop.laid[1].piece.pose.y;
    stage.platforms(spaced(-350, 350, 140).map((x) => [x, -563]));
    stage.platforms([-140, 0, 140].map((x) => [x, loopY + 22]));
    stage.put('station', pose(0, loopY + 63, EAST), 0.5);

    // the road past the station, and one across the plain to the hamlet at the back
    const front = loopY + 110;
    const hamlet = front + 5 * 140 + 34;
    stage.column('road-cross', 0, [front, hamlet], EAST);
    for (const side of [-1, 1]) {
      stage.row('road', spaced(87, 647, 140).map((x) => side * x), front, EAST);
      stage.row('road', spaced(87, 507, 140).map((x) => side * x), hamlet, EAST);
      stage.row('building', [89, 150].map((x) => side * x), front - 41, EAST);
      stage.row('tower', [222, 296].map((x) => side * x), front - 49, EAST);
      stage.row('building', [50, 111, 172].map((x) => side * x), front + 41, WEST);
      stage.row('house', spaced(231, 603, 62).map((x) => side * x), front + 39, WEST);
      stage.row('house', [70, 134, 262, 326, 454].map((x) => side * x), hamlet + 40, WEST);
      stage.row('house', [54, 178, 240, 372, 500].map((x) => side * x), hamlet - 39, EAST);
    }
    stage.column('road', 0, spaced(front + 87, hamlet - 87, 140), NORTH);

    // the plain, with farmsteads in their own groves here and there
    const farms = new Set(['3:1', '-5:2', '-2:4', '5:4']);
    const rows = spaced(front + 113, front + 613, 100);
    rows.forEach((y, row) => {
      for (const side of [-1, 1]) {
        for (let col = 1; col <= 7; col++) {
          const x = side * (87 + (col - 1) * 140);
          if (!farms.has(`${side * col}:${row}`)) {
            stage.put('field', pose(x, y, EAST));
            continue;
          }
          stage.put('house', pose(x - 6, y + 4, WEST));
          stage.clump(x + 42, y + 20, 4, 24, 0.2);
          stage.clump(x - 48, y + 22, 3, 18, 0.2);
        }
      }
    });

    stage.masts(main, 'right');
    stage.masts(back, 'right');
    stage.woods([-560, 560], [420, 520], 16, 0.5);
    for (const side of [-1, 1]) {
      stage.woods([side * 1160, side * 960], [-560, -380], 5, 0.4);
      stage.woods([side * 1160, side * 960], [380, 560], 5, 0.4);
      stage.woods([side * 640, side * 900], [330, 420], 4, 0.4);
      stage.woods([side * 720, side * 960], [-400, -300], 4, 0.3);
    }

    return {
      layout: stage.layout,
      trains: [
        // coming round the great curve towards the station, where the other one lets it by
        { type: 'e5', livery: 'hayabusa', cars: 5, at: placeOn(back, back.laid.length - 1, 90) },
        { type: 'e2', livery: 'hayate', cars: 4, at: placeOn(loop, 3, 42) },
      ],
    };
  },
};
