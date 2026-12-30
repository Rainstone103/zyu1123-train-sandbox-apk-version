import type { SceneryItem } from './layout';
import type { Pose } from './math';
import { getSceneryDef, onTable } from './scenery';
import { type Stretch, nearestOnStretch, spotOn } from './traffic';

/** Level crossings: a road over the track, closed to the road for as long as there is a train on it or before it. */

/** A level crossing, and where on the table its rails have their middle. */
export interface LevelCrossing {
  item: SceneryItem;
  rails: readonly Pose[];
}

/** A line belongs to a crossing if it passes this near the middle of its rails, and lies no higher above them than this. */
const ON_IT = 3;

/** By the scenery of a table, which is another list as soon as anything about it has changed. */
const known = new WeakMap<readonly SceneryItem[], readonly LevelCrossing[]>();

export function crossingsOf(scenery: readonly SceneryItem[]): readonly LevelCrossing[] {
  let found = known.get(scenery);
  if (!found) {
    found = scenery.flatMap((item) => {
      const { through } = getSceneryDef(item.kind);
      return through?.level ? [{ item, rails: through.at.map((x) => onTable(item, x, 0)) }] : [];
    });
    known.set(scenery, found);
  }
  return found;
}

/** Does a stretch of track lead over a crossing, and not just past it or high above it? */
const leadsOver = (track: Stretch, { rails }: LevelCrossing): boolean =>
  rails.some(({ x, y, z }) => {
    if (Math.hypot(track.x - x, track.y - y) > track.radius + ON_IT) return false;
    const { s, dist } = nearestOnStretch(track, x, y);
    return dist < ON_IT && Math.abs(spotOn(track, s).z - z) < ON_IT;
  });

/** Those of the crossings that any of this track leads over, by their ids. */
export const crossedBy = (crossings: readonly LevelCrossing[], track: readonly Stretch[]): string[] =>
  crossings.flatMap((crossing) => (track.some((stretch) => leadsOver(stretch, crossing)) ? [crossing.item.id] : []));
