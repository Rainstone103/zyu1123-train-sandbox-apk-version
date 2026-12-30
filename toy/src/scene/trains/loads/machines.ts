import { paint } from '../../drawing/ink';
import type { Site } from '../../scenery/kit/site';
import { UNDER, flanks, hull } from '../../scenery/kit/vehicles';
import { tracks } from './armour';

/** A bulldozer with its blade let down, low enough to go under a bridge. */
export function bulldozer(b: Site, colour: string): void {
  const coat = paint(colour);
  const glass = paint('#6d8288', 'bare');
  const half = 7.6;
  tracks(b, coat, half, 3.1, [6.6, 3.3, 0, -3.3, -6.6], 1.3, [9.6, -9.6], 6);
  hull(b, coat, [[-10.4, 3.4], [10, 3.4], [10.6, 9.8], [1.6, 10.6], [1.2, 9.2], [-10.4, 9.2]], half - 3.4);
  hull(b, coat, [[-9.6, 6.2], [1.4, 6.2], [1.4, 9.4], [-9.6, 9.4]], half - 0.8);
  // the cab, all glass between its posts
  hull(b, coat, [[-8, 9.4], [1.2, 9.4], [0.4, 17], [-7.4, 17]], 4.6);
  hull(b, coat, [[-8.6, 17], [1.4, 17], [1.2, 17.9], [-8.2, 17.9]], 5.2);
  flanks(b, 4.6, (side) => side.shape(glass, [[-7, 10.6], [-3.6, 10.6], [-3.6, 16.2], [-6.8, 16.2]]).shape(glass, [[-2.8, 10.6], [0.5, 10.6], [-0.1, 16.2], [-2.8, 16.2]]));
  b.facet(glass, [[-3.9, 10.8, 1.2], [3.9, 10.8, 1.2], [3.8, 16.2, 0.65], [-3.8, 16.2, 0.65]], false);
  b.at(0, 0, 0, () => b.facet(glass, [[-3.9, 11.4, 8], [3.9, 11.4, 8], [3.8, 16.2, 7.6], [-3.8, 16.2, 7.6]], false), Math.PI);
  b.rod(UNDER, [1.8, 10, 5.4], [1.8, 14.6, 5.4], 0.6, { sides: 9 });
  b.rect(UNDER, -3.4, 3.4, 4.6, 9, 10.75);
  // the blade is hollow in front, and two arms push it
  b.at(0, 0, 0, () => {
    b.prism(coat, [[13.2, 0.4], [14.2, 0.3], [13.4, 2.4], [13.2, 4.6], [13.7, 6.8], [14.6, 8.4], [13.4, 8.4], [12.4, 6.6], [12.2, 3]], -10, 10);
    for (const s of [-1, 1]) b.prism(coat, [[-2, 2.2], [12.6, 1.6], [12.6, 3], [-2, 3.4]], s * 8.3 - 0.5, s * 8.3 + 0.5);
  }, -Math.PI / 2);
}
