import { pose } from '../math';
import { EAST, type Sample, Stage, Track, WEST, placeOn } from './kit';

/** The smallest thing worth running a train on, with most of the table left for the visitor. */
export const start: Sample = {
  id: 'start',
  name: '起步小圈',
  about: '最小的一圈，加一段停车线和一座小站。两台单节的柴油车，一台在圈上，一台停在边上。桌面大半空着，留给你自己往外铺。',

  build() {
    const track = new Track();
    const points = track.split('L', pose(-280, -280, EAST));
    const main = track.line(points.on, 'S140 S280 L280*4 S280*2 L280*4');
    const siding = track.line(points.off, 'R541 S140 END');

    const stage = new Stage(track.pieces, 40);
    stage.platforms([-70, 70].map((x) => [x, -302]));
    stage.put('station', pose(0, -344, WEST), 0.5);
    stage.row('road', [-140, 0, 140], -392, EAST);
    stage.row('house', [-105, 105], -353, WEST, [0.32, 0.71]);
    stage.row('house', [-150, -88], -120, WEST);
    stage.clump(60, 60, 7, 80, 0);
    stage.clump(-150, 110, 5, 60, 1);
    stage.clump(-330, -20, 5, 60);
    stage.clump(330, 20, 6, 70);
    stage.clump(-250, -350, 4, 40);
    stage.clump(250, -350, 4, 40);
    stage.woods([-560, 560], [330, 400], 5);

    return {
      layout: stage.layout,
      trains: [
        // both go round the same way once the second one has come out
        { type: 'kiha40', livery: 'gono', cars: 1, at: placeOn(main, 0, 71, true) },
        { type: 'kiha40', livery: 'shuto', cars: 1, at: placeOn(siding, 1, 25, true) },
      ],
    };
  },
};
