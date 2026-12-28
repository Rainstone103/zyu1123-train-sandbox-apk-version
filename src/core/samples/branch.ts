import { pose } from '../math';
import { EAST, NORTH, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** A line that goes from one place to another, three times across the table, without closing. */
export const branch: Sample = {
  id: 'branch',
  name: '山里的支线',
  about: '不是一圈，而是一条有头有尾的单线，绕两个大弯，从山下的小镇通到山里的终点。柴油车从山里下来，D51 在小站的红灯前等它；会了车，信号放行，再上山。',

  build() {
    const track = new Track();
    const near = -555;
    // the lower terminus, where the engine can run round its train
    track.line(pose(-1080, near, WEST), 'END');
    const lead = track.line(pose(-1080, near, EAST), 'S140');
    const west = track.split('L', lead.end);
    const main = track.line(west.on, 'S280*3');
    const east = track.merge('R', main.end);
    const loop = track.line(west.off, 'R541 S280*2 R541');
    // across the table, back again, and across once more
    const up = track.line(east.on, 'S280*2 S140 L280*4 S280*6 S70 R280*4 S280*7 END');

    const stage = new Stage(track.pieces, 51);
    const loopY = loop.laid[1].piece.pose.y;
    const [middle, far] = [near + 560, near + 1120];

    // ---- signals: two trains can pass each other in the station and nowhere else. Up from there is to the left of the run
    stage.signal(main, 2, 110);
    stage.signal(loop, 2, 250);
    stage.signal(up, 0, 200, { back: true, home: true });
    // and one for each way at the halt, behind which another train can follow
    stage.signal(up, 11, 60);
    stage.signal(up, 9, 265, { back: true });

    // ---- the town at the foot of the hills
    stage.platforms([-520, -380, -240].map((x) => [x, loopY + 22]));
    stage.put('station', pose(-380, loopY + 63, EAST), 0.5);
    const street = loopY + 110;
    stage.put('road-cross', pose(-380, street, EAST));
    stage.row('road', spaced(-1027, -467, 140), street, EAST);
    stage.row('road', spaced(-293, 127, 140), street, EAST);
    stage.row('building', [-476, -537, -284, -223], street - 41, EAST);
    stage.row('building', [-428, -332, -271], street + 41, WEST);
    stage.row('house', spaced(-1000, -504, 62), street + 39, WEST);
    stage.row('house', spaced(-194, 116, 62), street + 39, WEST);
    stage.row('house', spaced(-900, -652, 62), street - 39, EAST);
    stage.row('house', spaced(-140, 46, 62), street - 39, EAST);
    stage.put('road', pose(-380, street + 87, NORTH));
    stage.put('road', pose(-380, street + 227, NORTH));

    // ---- fields on the flat land between the first and the second crossing
    for (const y of [-300, -200, -100]) stage.row('field', spaced(-223, 897, 140), y, EAST);
    stage.row('field', [320, 460, 600, 740, 880], -400, EAST);
    stage.row('field', [320, 460, 600, 740], -500, EAST);
    for (const y of [-250, -150]) stage.row('field', [-1080, -940, -800, -660, -520], y, EAST);
    stage.woods([-1160, -420], [-90, -40], 6, 0.3);

    // ---- a halt half way
    stage.platforms([-30, -170].map((x) => [x, middle + 22]));
    stage.put('house', pose(-100, middle + 62, WEST), 0.32);
    stage.row('house', [-300, -238, 60, 122], middle + 70, WEST);
    stage.row('road', spaced(-380, 180, 140), middle + 108, EAST);
    stage.row('house', [-330, -268, -140, 40, 102], middle + 148, WEST);

    // ---- the end of the line, in the woods
    stage.platforms([740, 880, 1020].map((x) => [x, far - 22]));
    stage.put('station', pose(880, far - 63, WEST), 0.5);
    stage.row('road', spaced(600, 1020, 140), far - 111, EAST);
    stage.row('house', [700, 764, 996, 1060], far - 72, WEST);
    stage.row('house', [650, 712, 840, 902, 1010], far - 150, EAST);

    stage.woods([-700, 560], [middle + 190, far - 40], 60, 0.65);
    stage.woods([560, 1150], [middle + 60, far - 200], 26, 0.65);
    stage.woods([-860, -640], [middle + 60, far - 60], 12, 0.65);
    stage.woods([200, 640], [middle + 40, middle + 200], 9, 0.6);
    stage.woods([-1170, -960], [middle + 40, 560], 9, 0.5);
    stage.woods([1000, 1170], [-560, -40], 6, 0.3);

    return {
      layout: stage.layout,
      trains: [
        // at the platform of the lower terminus, and at the far end of the line, facing down
        { type: 'd51', livery: 'brown', cars: 5, at: placeOn(loop, 2, 235) },
        { type: 'kiha40', livery: 'shuto', cars: 2, at: placeOn(up, 23, 215, true) },
      ],
    };
  },
};
