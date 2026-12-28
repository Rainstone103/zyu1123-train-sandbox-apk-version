import { DEG, pose } from '../math';
import { EAST, NORTH, type Sample, Stage, Track, placeOn, spaced } from './kit';

/** A figure of eight whose two lines meet at different heights: one on a truss bridge, the other out of a tunnel below it. */
export const flyover: Sample = {
  id: 'flyover',
  name: '立体八字线',
  about: '八字线的两条线在正中间一上一下：上面的走桁架桥，下面的刚从隧道里出来。两个圈都是坡道，一圈下来上坡、高架、过桥、下坡、钻山洞都有，信号机也挂到了高架边上。',

  build() {
    const track = new Track();
    // both lines pass the middle askew, as in the level figure of eight: each loop leaves it at 45 degrees
    const low = 45 * DEG;
    const out = 317;
    const from = (h: number) => pose(-out * Math.cos(h), -out * Math.sin(h), h);
    // the lower line, level through the middle, with a hill over the first of it
    const under = track.line(from(low), 'TN280 S18.5*4 S280');
    // each loop climbs all the way round and comes back level, 55 mm up; between them, the bridge
    const loop = 'R317+*6 S18.5+*2 S140+';
    const east = track.line(under.end, loop);
    const west = track.line(pose(from(low).x, from(low).y, low + Math.PI), loop);
    track.line(east.end, 'TB280');

    const stage = new Stage(track.pieces, 21);
    // the halt, on the lower line where it comes out from under the bridge
    const beside = (along: number, off: number): readonly [number, number] => [
      along * Math.cos(low) - off * Math.sin(low),
      along * Math.sin(low) + off * Math.cos(low),
    ];
    stage.platforms([beside(177, -22)]);
    stage.put('house', pose(...beside(177, -70), low), 0.32);

    // signals for the way that both trains go, up on the slopes and down by the halt
    stage.signal(under, 5, 250);
    stage.signal(east, 3, 0);
    stage.signal(west, 8, 60, { back: true });
    stage.signal(west, 3, 0, { back: true });

    // rice inside both loops, where the ground is flat, with a farm track through the middle of each
    for (const middle of [-448, 448]) {
      stage.row('road', spaced(middle - 140, middle + 140, 140), 0, EAST);
      for (const y of [-67, 67]) stage.row('field', spaced(middle - 70, middle + 70, 140), y, EAST);
      for (const [x, y] of [[-150, 165], [150, 165], [-150, -165], [150, -165]]) stage.clump(middle + x, y, 4, 34, 0.2);
    }

    // a road along the front, which the village stands on
    const street = -500;
    stage.put('road-cross', pose(0, street, EAST));
    stage.row('road', [...spaced(-787, -87, 140), ...spaced(87, 787, 140)], street, EAST);
    stage.column('road', 0, [street + 87, street + 227], NORTH);
    stage.row('building', [-60, 60], street + 40, Math.PI, [0.21, 0.63]);
    stage.row('house', [-320, -258, -196, -134, 134, 196, 258, 320], street + 38, Math.PI);
    stage.row('house', [-640, -578, -390, -72, 72, 390, 452, 640, 702], street - 38, EAST);

    // woods along the back and at both ends, and on the hill
    stage.woods([-1160, 1160], [400, 560], 24, 0.5);
    for (const side of [-1, 1]) {
      stage.woods([side * 860, side * 1160], [-240, 400], 10, 0.4);
      stage.woods([side * 800, side * 1160], [-440, -260], 5, 0.4);
    }
    stage.woods([-150, 150], [190, 400], 6, 0.4);

    return {
      layout: stage.layout,
      trains: [
        // one waits at the halt for the line ahead, and one is on its way down from the bridge
        { type: 'kiha58', livery: 'kyuko', cars: 2, at: placeOn(under, 5, 230) },
        { type: '115', livery: 'shonan', cars: 3, at: placeOn(west, 3, 120, true) },
      ],
    };
  },
};
