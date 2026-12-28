import { tableOf } from '../board';
import { portPose } from '../layout';
import { pose } from '../math';
import { SPACING } from '../pieces';
import { BLOCK, homes, offices, park, shops } from './blocks';
import { EAST, NORTH, type Run, type Sample, Stage, Track, WEST, placeOn, spaced } from './kit';

/** A great station on a great table: the fast line on slabs, the four tracks of an ordinary one beside it, and a goods yard beyond the viaduct. */
export const hub: Sample = {
  id: 'hub',
  name: '新干线大车站',
  about: '一张 3600×1800 的大桌子。新干线的板式轨道有四股，边上两股停站，中间两股越行；出站爬上高架，从大桁架桥上越过去货场的线。旁边是普通铁路的岛式站台，进出站都看信号机，道岔有交叉渡线、交分、三开和曲线的。',

  build() {
    const board = tableOf(3600, 1800);
    const track = new Track();

    // ---- the fast line: the two in the middle pass, and those on either side stop
    const fast = -666;
    const cross = track.add('PX280', pose(-1260, fast, EAST));
    const inside = track.split('L', portPose(cross, 1));
    const passIn = track.line(inside.on, 'S280-SL*7');
    const stopIn = track.line(inside.off, 'R541 S280-SL*6 R541');
    const outside = track.split('R', portPose(cross, 3));
    const passOut = track.line(outside.on, 'S280-SL*7');
    const stopOut = track.line(outside.off, 'L541 S280-SL*6 L541');
    track.merge('L', passOut.end);
    // both together up on to the viaduct, over the bridge at the back and down again
    const climb = 'DL465-45-SL+*2 DS280-SL+ DL465-45-SL+*2';
    const high = track.line(track.merge('R', passIn.end).on, `${climb} HDS280-SL DTB560 HDS280-SL*6 ${climb.replaceAll('+', '-')}`);

    // ---- the ordinary line: slips at both ends of the station, and an island on either side of the two tracks in the middle
    const near = fast + 217;
    const west = -1115.25;
    const long = 'S280-PC*5 S99-PC*2 S72.5-PC'; // as long as the way round through a platform track
    const before = track.line(pose(west, near, EAST), 'S140-PC');
    const slipWest = track.add('PXL140-15', before.end);
    const middle = track.line(portPose(slipWest, 1), long);
    const slipEast = track.add('PXR140-15', middle.end);
    const upper = track.line(portPose(slipWest, 3), 'S140-PC R541-15-PC S280-PC*4 R541-15-PC S140-PC');
    const entry = track.split('L', pose(west, near - SPACING, EAST));
    const fork = track.split('R', entry.on);
    const through = track.line(fork.on, long);
    const joint = track.merge('L', through.end);
    const lower = track.line(fork.off, 'S140-PC L541-15-PC S280-PC*4 L541-15-PC S140-PC');
    // round the right-hand end, where curved points lead to a siding for trains that turn back
    const curved = track.add('CPL317/280-45', track.line(portPose(slipEast, 1), 'S140-PC L317-45-PC*2 S140-PC').end);
    const backIn = track.line(portPose(curved, 1), 'L317-45-PC S280-PC*7 S99-PC*2 S72.5-PC');
    track.line(portPose(curved, 2), 'L280-45-PC S280-PC*4 END');
    const bendOut = track.line(track.merge('R', joint.on).on, 'L354-45-PC*2 S140-PC L354-45-PC*2 S140-PC');
    const branch = track.split('R', bendOut.end, '280-30');
    const backOut = track.line(branch.on, 'S280-PC*6 S99-PC*2 S72.5-PC');
    // and round the left-hand one, two tracks in one piece
    const pair = track.line(backIn.end, 'DL391-45*2');
    track.line(portPose(pair.laid[1].piece, 3), 'S33*2');
    track.line(pair.end, 'S33*2 DL391-45*2');

    // ---- the goods yard: under the bridge, three ways at once, and two more tracks from the third
    const three = track.add('PRL541/280-15', track.line(branch.off, 'S280 S70 L280-15*2').end);
    const first = track.line(portPose(three, 3), 'R541 S280*6 END');
    const second = track.line(portPose(three, 1), 'S140 S280*6 END');
    const third = track.split('L', portPose(three, 2));
    const goods = track.line(third.off, 'S280*6 END');
    const fourth = track.split('L', third.on);
    const next = track.line(fourth.off, 'S280*5 S140 END');
    const last = track.line(fourth.on, 'L541 S280*5 END');

    const stage = new Stage(track.pieces, 3600, { board });
    const yOf = (run: Run, n: number): number => run.laid[n].piece.pose.y;

    // ---- signals beside the ordinary line; the fast one has them in the cabs of its trains.
    // Into the station and out of it, on the inner track, and the way round to there
    stage.signal(before, 0, 70, { home: true });
    stage.signal(middle, 6, 30);
    stage.signal(upper, 5, 250);
    for (const n of [1, 4, 7]) stage.signal(backIn, n, 140);
    // the same on the outer one, and before the points where the goods trains join it
    stage.signal(bendOut, 0, 200, { back: true, home: true });
    stage.signal(through, 1, 0, { back: true });
    stage.signal(lower, 2, 30, { back: true });
    stage.signal(backOut, 6, 0, { back: true });
    stage.signal(backOut, 3, 140, { back: true });
    stage.signal(backOut, 0, 60, { back: true });
    for (const [run, n] of [[first, 1], [second, 1], [goods, 0], [next, 0], [last, 1]] as const) stage.signal(run, n, 150, { back: true });

    // ---- both stations, back to back. All of a platform has a roof but its ends
    const platform = (from: number, to: number, y: number, facing: number): void => {
      const xs = spaced(from, to, 140);
      stage.row('platform', [xs[0], xs[xs.length - 1]], y, facing);
      stage.row('platform-roof', xs.slice(1, -1), y, facing);
    };
    const beside = 22.8;
    platform(-560, 840, yOf(stopOut, 1) - beside, EAST);
    platform(-560, 840, yOf(stopIn, 1) + beside, WEST);
    for (const y of [yOf(lower, 2), near, yOf(upper, 2)]) platform(-420, 420, y + beside, WEST);
    for (const y of [yOf(lower, 2), near - SPACING, yOf(upper, 2)]) platform(-420, 420, y - beside, EAST);

    // ---- the street in front of them
    const front = yOf(stopOut, 1) - 115;
    stage.put('station', pose(140, front + 47, WEST), 0.5);
    stage.row('road', spaced(-1540, 1540, 140), front, EAST);
    stage.row('tower', [-430, -350, -20, 300, 380, 700, 780], front + 49, WEST);
    for (const [from, to] of [[-1100, -500], [-280, -100], [460, 640], [850, 1210]]) stage.row('building', spaced(from, to, 60), front + 41, WEST);
    stage.woods([-1780, 1780], [-887, -882], 30, 0.1);

    // ---- the city behind them, as far as the tracks at the back
    const plaza = yOf(upper, 2) + 114;
    const main = plaza + BLOCK;
    stage.put('station', pose(0, plaza - 47, EAST), 0.5);
    stage.row('building', [...spaced(-450, -90, 60), ...spaced(90, 450, 60)], plaza - 42, EAST);
    const avenues = spaced(-4, 4, 1).map((i) => i * BLOCK);
    for (const x of avenues) {
      stage.column('road-cross', x, [plaza, main], EAST);
      stage.column('road', x, [plaza + 87, plaza + 227], NORTH);
    }
    const plan = [homes, park, shops, offices, offices, shops, homes, homes];
    avenues.slice(0, -1).forEach((x, i) => {
      for (const y of [plaza, main]) stage.row('road', [x + 87, x + 227], y, EAST);
      plan[i](stage, x + BLOCK / 2, plaza + BLOCK / 2);
      if (i % 3 === 1) stage.row('tower', [x + 65, x + 157, x + 249], main + 49, WEST);
      else if (i % 3 === 2) stage.row('building', spaced(x + 52, x + 262, 70), main + 41, WEST);
      else stage.row('house', spaced(x + 49, x + 265, 54), main + 39, WEST);
      stage.row('house', spaced(x + 49, x + 265, 54), main + 100, EAST);
      stage.row('house', spaced(x + 49, x + 265, 54), main + 145, WEST);
    });

    // ---- at the foot of the viaduct, and round either end of it
    stage.row('house', spaced(-1090, 530, 54), yOf(high, 8) - 68, EAST);
    for (const side of [-1, 1]) {
      stage.column('house', side * 1598, spaced(-340, 240, 54), side * NORTH);
      stage.woods([side * 1330, side * 1540], [-560, -330], 7, 0.2);
      stage.woods([side * 1340, side * 1560], [240, 420], 8, 0.3);
      stage.woods([side * 1600, side * 1780], [-860, -640], 10, 0.4);
    }

    // ---- boxes beside the yard, and the suburb at the other end of its road
    const haul = yOf(last, 1) + 78;
    stage.row('road', spaced(-1610, 1610, 140), haul, EAST);
    stage.row('containers', spaced(-1560, -170, 63), haul - 40, WEST);
    for (const y of [haul + 37, haul + 75]) stage.row('containers', spaced(-1560, -120, 58), y, WEST);
    stage.row('building', [-40, 24], haul + 42, WEST, [0.5, 0.72]); // ramen and soba for the drivers
    stage.row('house', spaced(110, 1620, 54), haul + 39, WEST);
    stage.row('house', spaced(320, 1620, 54), haul - 39, EAST);
    for (const y of [haul - 112, haul - 212]) stage.row('field', spaced(760, 1600, 140), y, EAST);
    stage.woods([360, 660], [haul - 130, haul - 70], 9, 0.3);
    for (const side of [-1, 1]) stage.woods([side * 1680, side * 1780], [560, 880], 9, 0.4);

    for (const run of [backIn, pair]) stage.masts(run, 'left');
    for (const run of [bendOut, backOut]) stage.masts(run, 'right');

    return {
      layout: stage.layout,
      trains: [
        // All keep to the left. The first stands at the platform, and the second comes over the viaduct on the outer track of the two
        { type: 'e5', livery: 'hayabusa', cars: 8, at: placeOn(stopIn, 6, 100) },
        { type: 'e7', livery: 'kagayaki', cars: 8, at: { ...placeOn(high, 9, 100, true), path: 1 } },
        { type: 'e235', livery: 'yamanote', cars: 8, at: placeOn(middle, 5, 40) },
        { type: 'e353', livery: 'azusa', cars: 7, at: placeOn(lower, 2, 60, true) },
        { type: 'ef210', livery: 'momotaro', cars: 8, at: placeOn(goods, 0, 170, true) },
      ],
    };
  },
};
