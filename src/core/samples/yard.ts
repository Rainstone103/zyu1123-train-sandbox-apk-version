import { pose } from '../math';
import { EAST, NORTH, type Run, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** An oval at the back, and in front of it five sidings fanning out from a ladder of points. */
export const yard: Sample = {
  id: 'yard',
  name: '货运站',
  about: '五股停车线从一排道岔上散开，每股都通到车挡，里面停着两列货车。外面一圈归南武线的电车：每股出口的信号机等它过去，才扳好道岔放货车出来。跑完一圈，再倒进另一股。',

  build() {
    const track = new Track();
    const near = -60;
    const throat = track.split('R', pose(-700, near, EAST));
    const main = track.line(throat.on, 'S280*4 S140 L317*4 S280*5 L317*4');
    // the ladder: each set of points stands on the straight leg of the one before
    const sidings: Run[] = [];
    let at = throat.off;
    for (const plan of ['S280*5 END', 'S280*4 S140 END', 'S280*4 END', 'S280*3 S140 END']) {
      const points = track.split('L', at);
      sidings.push(track.line(points.off, plan));
      at = points.on;
    }
    sidings.push(track.line(at, 'L541 S280*3 END'));
    const last = sidings[4].laid[1].piece.pose.y;

    const stage = new Stage(track.pieces, 210);
    // ---- signals for the way out, which all the trains take: at the end of every siding and of the platform, and four more round the oval
    for (const siding of sidings) stage.signal(siding, siding === sidings[4] ? 1 : 0, 150, { back: true });
    for (const [n, along] of [[0, 150], [15, 80], [11, 210], [8, 60], [3, 270]]) stage.signal(main, n, along, { back: true });

    // ---- the goods yard: boxes along the last siding, and a road to carry them away
    stage.row('containers', spaced(170, 926, 63), last - 38, EAST);
    stage.row('road', spaced(-370, 890, 140), last - 78, EAST);
    stage.row('containers', spaced(230, 926, 58), last - 116, EAST);
    stage.row('containers', spaced(230, 926, 58), last - 154, EAST);
    stage.row('building', [86, 150], last - 128, WEST, [0.5, 0.72]); // ramen and soba for the drivers
    const street = -545;
    stage.put('road-cross', pose(-457, last - 78, EAST));
    stage.column('road', -457, [last - 165], NORTH);
    stage.put('road-cross', pose(-457, last - 252, EAST));
    stage.row('road', spaced(-370, 1030, 140), last - 252, EAST);
    stage.row('road', spaced(-1104, -544, 140), last - 252, EAST);
    stage.row('house', spaced(-1040, -540, 62), last - 212, WEST);
    stage.row('house', spaced(-410, 24, 62), last - 212, WEST);
    stage.row('house', spaced(-1040, 950, 62), street - 8, EAST);

    // ---- the passenger station, and the suburb inside the loop
    stage.platforms(spaced(-210, 210, 140).map((x) => [x, near + 22]));
    stage.put('station', pose(0, near + 63, EAST), 0.5);
    const [low, high] = [near + 110, near + 424];
    for (const x of [-314, 0, 314]) {
      stage.column('road-cross', x, [low, high], EAST);
      stage.column('road', x, [low + 87, low + 227], NORTH);
    }
    for (const y of [low, high]) stage.row('road', [-541, -401, -227, -87, 87, 227, 401, 541], y, EAST);
    for (const side of [-1, 1]) {
      stage.row('building', [89, 150, 211].map((x) => side * x), low - 41, EAST);
      stage.row('building', [47, 108, 169, 230].map((x) => side * x), low + 41, WEST);
      stage.row('house', spaced(47, 263, 54).map((x) => side * x), low + 98, WEST);
      stage.row('house', spaced(47, 263, 54).map((x) => side * x), high - 39, EAST);
      stage.row('field', [401, 541, 681].map((x) => side * x), low + 73, EAST);
      stage.row('field', [401, 541, 681, 821].map((x) => side * x), low + 173, EAST);
      stage.row('house', [360, 422, 484, 546].map((x) => side * x), high - 39, EAST);
      stage.woods([side * 60, side * 250], [low + 150, high - 90], 5, 0.2);
      stage.woods([side * 380, side * 640], [low - 60, low - 40], 5, 0.2);
      stage.woods([side * 60, side * 700], [high + 40, high + 90], 9, 0.4);
      stage.woods([side * 1060, side * 1160], [-40, 560], 9, 0.4);
      stage.woods([side * 940, side * 1160], [440, 560], 5, 0.4);
    }
    stage.woods([-1160, -720], [-330, -100], 16, 0.4);
    stage.woods([-700, -520], [-330, -180], 5, 0.3);
    stage.woods([-400, 60], [last - 120, last - 180], 4, 0.3);

    stage.masts(main, 'right');
    stage.masts(sidings[4], 'right');

    return {
      layout: stage.layout,
      trains: [
        // ready to leave the third siding, facing the way out; at the platform; and beside the stacks of containers.
        // all of them go round the same way
        { type: 'ef210', livery: 'momotaro', cars: 5, at: placeOn(sidings[2], 0, 170, true) },
        { type: 'e233', livery: 'nambu', cars: 4, at: placeOn(main, 1, 2, true) },
        { type: 'dd51', livery: 'jnr', cars: 4, at: placeOn(sidings[4], 1, 170, true) },
      ],
    };
  },
};
