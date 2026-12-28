import { pose } from '../math';
import { EAST, NORTH, type Sample, Stage, Track, WEST, placeOn } from './kit';

/** An oval of 280 mm curves with a passing loop along the near side, a station on it and a small town inside. */
export const town: Sample = {
  id: 'town',
  name: '小镇环线',
  about: '一圈环线，近处多一股待避线。站外的进站信号机会自己扳道岔，把列车引到空着的那一股。站前有拉面馆和果蔬店，街上有书店、咖啡馆和理发店，两头是稻田。',

  build() {
    const track = new Track();
    // the main line, anticlockwise from the south-west corner
    const west = track.split('L', pose(-560, -280, EAST));
    const main = track.line(west.on, 'S280*3');
    const east = track.merge('R', main.end);
    const back = track.line(east.on, 'L280*4 S280*4 L280*4');
    // the passing loop, inside the oval
    const loop = track.line(west.off, 'R541 S280*2 R541');

    const stage = new Stage(track.pieces, 103);
    const mainY = main.laid[0].piece.pose.y;
    const loopY = loop.laid[1].piece.pose.y;

    // The station: a platform outside the main line and one inside the loop. Its
    // building stands behind the outer one, with a road past the front of it.
    stage.platforms([-210, -70, 70, 210].map((x) => [x, mainY - 22]));
    stage.platforms([-140, 0, 140].map((x) => [x, loopY + 22]));
    stage.put('station', pose(0, -344, WEST), 0.5);
    stage.row('road', [-280, -140, 0, 140, 280], -392, EAST);
    // a shop on either side of it, picked by variant: ramen and vegetables
    stage.row('building', [-86, 86], -351, WEST, [0.5, 0.17]);
    stage.row('house', [-214, -152, 152, 214], -353, WEST, [0.45, 0.15, 0.55, 0.41]);

    // Signals for both ways round. Those before the station find a train the track that is free, so that two can pass each other there.
    stage.signal(back, 11, 110, { home: true });
    stage.signal(main, 2, 105);
    stage.signal(loop, 2, 245);
    stage.signal(back, 4, 70);
    stage.signal(back, 7, 0);
    stage.signal(back, 0, 110, { back: true, home: true });
    stage.signal(main, 0, 105, { back: true });
    stage.signal(loop, 1, 35, { back: true });
    stage.signal(back, 6, 0, { back: true });

    // The town: one block of streets, with a road out to either side. The shops
    // face the viewer across the gap left between the houses.
    const [corner, lower, upper] = [87, -143, 31];
    for (const x of [-corner, corner]) {
      stage.column('road-cross', x, [lower, upper], EAST);
      stage.put('road', pose(x, (lower + upper) / 2, NORTH));
    }
    stage.row('road', [-314, -174, 0, 174, 314], lower, EAST);
    stage.row('road', [-174, 0, 174], upper, EAST);
    // and three more: a bookshop, a coffee house and a barber
    stage.row('building', [-35, 35, 137], -101, WEST, [0.34, 0.28, 0.76]);
    stage.row('house', [-320, -258, -196, -134, 200, 262, 324], -103, WEST);
    stage.row('house', [-330, -268, -206, -144, 144, 206, 268, 330], -184, EAST);
    stage.row('house', [-35, 35], -9, EAST);
    stage.row('house', [-210, -148, -31, 31, 148, 210], 71, WEST, [0.22, 0.5, 0.3, 0.78, 0.11, 0.63]);
    stage.row('tree', [-112, 112], -190, EAST, [0.5, 0.5]); // the green opposite the shops stays open

    // rice at either end of the town, inside the curves
    for (const side of [-1, 1]) {
      for (const y of [-50, 50]) stage.row('field', [side * 474, side * 614], y, EAST);
      stage.clump(side * 740, 10, 5, 50, 0.3);
      stage.clump(side * 540, side * 150, 5, 44, 0.3);
      stage.clump(side * 560, side * -150, 4, 40, 0.3);
    }

    stage.masts(main, 'right');
    stage.masts(back, 'right');

    stage.woods([-1160, 1160], [350, 560], 7); // along the back
    stage.woods([-1160, -900], [-560, 300], 4);
    stage.woods([900, 1160], [-560, 300], 4);
    for (const side of [-1, 1]) stage.woods([side * 200, side * 800], [-560, -440], 3); // along the front, but not before the station
    stage.woods([-420, 420], [130, 230], 5); // behind the town

    return {
      layout: stage.layout,
      trains: [
        // on the far side, on its way round, and at the platform in the loop
        { type: '103', livery: 'yamanote', cars: 4, at: placeOn(back, 7, 200) },
        { type: '115', livery: 'shonan', cars: 4, at: placeOn(loop, 2, 230) },
      ],
    };
  },
};
