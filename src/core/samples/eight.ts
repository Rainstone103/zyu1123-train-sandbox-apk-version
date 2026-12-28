import { portPose } from '../layout';
import { DEG, pose } from '../math';
import { EAST, NORTH, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** A figure of eight lying on its side, with a flat crossing in the middle, among rice fields. */
export const eight: Sample = {
  id: 'eight',
  name: '乡间八字线',
  about: '两个圈在正中间平面交叉，跑一圈要过两次同一个路口。路口外有信号机守着：先到的先过，后到的在红灯前等。圈里是水田，边上有个无人小站。',

  build() {
    const track = new Track();
    // the crossing lies askew, so that each loop leaves it at 45 degrees
    const half = 18.5;
    const crossing = track.add('X37-90', pose(-half * Math.cos(45 * DEG), -half * Math.sin(45 * DEG), 45 * DEG));
    const loop = 'S280 S18.5 R317*6 S18.5 S280';
    const east = track.line(portPose(crossing, 1), loop);
    const west = track.line(portPose(crossing, 0), loop);

    const stage = new Stage(track.pieces, 8);
    // the halt, on the arm that runs down to the right
    const arm = east.laid[9].piece.pose;
    const beside = (along: number, off: number): readonly [number, number] => [
      arm.x + along * Math.cos(arm.h) - off * Math.sin(arm.h),
      arm.y + along * Math.sin(arm.h) + off * Math.cos(arm.h),
    ];
    stage.platforms([beside(140, 22)]);
    stage.put('house', pose(...beside(140, 66), arm.h), 0.32);

    // signals for the way that both trains go: one before the crossing on either line, and one half way round each loop
    stage.signal(west, 0, 105, { back: true });
    stage.signal(east, 9, 245);
    stage.signal(west, 5, 0, { back: true });
    stage.signal(east, 5, 0);

    // rice inside both loops, with a farm track through the middle of each
    for (const middle of [-448, 448]) {
      stage.row('road', spaced(middle - 210, middle + 210, 140), 0, EAST);
      for (const y of [-67, 67]) stage.row('field', spaced(middle - 140, middle + 140, 140), y, EAST);
      for (const y of [-167, 167]) stage.put('field', pose(middle, y, EAST));
      for (const [x, y] of [[-175, 170], [175, 170], [-175, -170], [175, -170]]) stage.clump(middle + x, y, 4, 34, 0);
    }

    // the village street along the front, and a lane up to the crossing
    const street = -500;
    stage.put('road-cross', pose(0, street, EAST));
    stage.row('road', [...spaced(-787, -87, 140), ...spaced(87, 787, 140)], street, EAST);
    stage.column('road', 0, [street + 87, street + 227], NORTH);
    // the village shops on the corner sell rice and vegetables, and show their fronts to the viewer
    stage.row('building', [-60, 60], street + 40, WEST, [0.21, 0.17]);
    stage.row('house', [-320, -258, -196, -134, 134, 196, 258, 320], street + 38, WEST);
    stage.row('house', [-640, -578, -390, -72, 72, 390, 452, 640, 702], street - 38, EAST);

    // hills of trees along the back and at both ends
    stage.woods([-1160, 1160], [400, 560], 26, 0.5);
    for (const side of [-1, 1]) {
      stage.woods([side * 830, side * 1160], [-240, 400], 11, 0.4);
      stage.woods([side * 760, side * 1160], [-440, -260], 5, 0.4);
      stage.woods([side * 920, side * 1160], [-560, -440], 4, 0.4);
    }
    stage.woods([-150, 150], [150, 420], 7, 0.4);
    stage.woods([-130, 130], [-330, -140], 4, 0.2);

    return {
      layout: stage.layout,
      trains: [
        // on the near left arm, coming towards the crossing, and at the halt, about to do the same
        { type: 'kiha40', livery: 'shuto', cars: 2, at: placeOn(west, 0, 150, true) },
        { type: 'kiha58', livery: 'kyuko', cars: 2, at: placeOn(east, 9, 225) },
      ],
    };
  },
};
