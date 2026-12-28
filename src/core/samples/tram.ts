import { tableOf } from '../board';
import { pose } from '../math';
import { EAST, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** A small table with the small curves on it: a line that runs in the street past the shops and through a hill, after the one to Enoshima. */
export const tram: Sample = {
  id: 'tram',
  name: '江之电小桌',
  about: '一张 900×600 的小桌子，弯道全是迷你曲线。江之电从商店街的路面轨道开过来，钻过小山，在站里和对面来的车会车。通勤车也转得过来，新干线就不行了。',

  build() {
    const board = tableOf(900, 600);
    const track = new Track();
    const [front, back] = [-205, 215];
    // along the street and round the corner, past the points of the depot
    const street = track.line(pose(-245, front, EAST), 'S140-WT*3 S70-WT L140-60-WT L140-30-WT');
    const gate = track.split('L', street.end, '140-30');
    const lane = track.line(gate.on, 'S70 L140-60 L140-30');
    // the station, where two trains can pass
    const west = track.split('L', lane.end, '140-30');
    const main = track.line(west.on, 'S280 S70');
    const east = track.merge('R', main.end, '140-30');
    track.line(west.off, 'R140-30 S140 S70 R140-30');
    // through the hill and back into the street
    const hill = track.line(east.on, 'L140-60 L140-30 TN140 L140-60-WT L140-30-WT');
    // the depot
    const yard = track.line(gate.off, 'L140-60 S70');
    const fork = track.split('L', yard.end, '140-30');
    const first = track.line(fork.on, 'S280 END');
    track.line(fork.off, 'R140-30 S140 S70 END');

    const stage = new Stage(track.pieces, 300, { board });
    stage.platforms([[35, back + 22]]);
    stage.put('house', pose(35, back + 57, WEST), 0.32);

    // the street: shops along the far side of it, and the road by the sea on this one
    stage.masts(street, 'left');
    stage.row('building', spaced(-180, 180, 60), front + 45, WEST, [0.17, 0.28, 0.34, 0.76, 0.5, 0.63, 0.21]);
    stage.row('road', spaced(-280, 280, 140), front - 37, EAST);
    // the lane behind them, where people live
    const lower = front + 86;
    stage.row('road', spaced(-210, 210, 140), lower, EAST);
    stage.row('house', spaced(-270, 270, 54), lower + 39, WEST);
    stage.row('house', [-162, -108, 0, 54, 162], lower + 97, EAST);
    // and between the depot and the station
    stage.row('house', spaced(-189, 135, 54), 126, EAST);

    for (const run of [lane, main, hill]) stage.masts(run, 'right');
    stage.woods([-300, -260], [-20, 140], 4, 0.4);
    stage.woods([220, 330], [-60, 10], 4, 0.2);
    stage.woods([230, 330], [100, 130], 3, 0.2);
    stage.woods([-420, 420], [255, 285], 9, 0.3);
    for (const side of [-1, 1]) stage.woods([side * 360, side * 430], [-280, -230], 4, 0.3);
    stage.woods([-340, 340], [-287, -280], 9, 0);
    stage.woods([420, 435], [-150, 200], 5, 0.2);

    return {
      layout: stage.layout,
      trains: [
        // in the street, in the station, and in the depot, ready to come out. All of them go round the way that leads out of there
        { type: 'enoden300', livery: 'green', cars: 4, at: placeOn(street, 0, 110, true) },
        { type: 'enoden300', livery: 'green', cars: 2, at: placeOn(main, 0, 62, true) },
        { type: 'enoden300', livery: 'green', cars: 2, at: placeOn(first, 0, 60, true) },
      ],
    };
  },
};
