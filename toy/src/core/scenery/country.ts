import type { SceneryItem } from '../layout';
import { getSceneryDef, isChinese, isInBoth } from './catalogue';
import { footprintDistance } from './ground';

/**
 * In which country a spot of the table is. Nobody has to say so, for what stands there tells: a platform beside a Chinese station has
 * its name in Chinese, and a taxi in a Chinese street drives on the right.
 */

/** What stands only in Japan. The names of what stands only in China say so. */
export const ONLY_IN_JAPAN = ['station', 'station-wood', 'house', 'building', 'shrine', 'torii', 'temple', 'five-storey-pagoda', 'thatched-house', 'storehouse', 'rice-rack'];
const tells = ({ kind }: SceneryItem): boolean => ONLY_IN_JAPAN.includes(kind) || (isChinese(kind) && !isInBoth(kind));

/** A car goes by another one that is as near as this, or they would meet head on. */
const SAME_STREET = 400;
/** But not by one of these, for some of them are the same kind of thing in China as in Japan. */
const ANYWHERE = ['army-tank', 'army-carrier', 'army-truck'];
const drives = ({ kind }: SceneryItem): boolean => !!getSceneryDef(kind).drives && !ANYWHERE.includes(kind);

/** Is it China at (x, y)? What stands nearest tells, but for a `car` another one comes first. Null if there is nothing that does. */
export function isChinaAt(scenery: readonly SceneryItem[], x: number, y: number, car = false): boolean | null {
  const nearest = (among: (item: SceneryItem) => boolean, within = Infinity): SceneryItem | null => {
    let [best, least]: [SceneryItem | null, number] = [null, within];
    for (const item of scenery) {
      if (!among(item)) continue;
      const far = footprintDistance(item, x, y);
      if (far < least) [best, least] = [item, far];
    }
    return best;
  };
  const by = (car && nearest(drives, SAME_STREET)) || nearest(tells);
  return by && isChinese(by.kind);
}
