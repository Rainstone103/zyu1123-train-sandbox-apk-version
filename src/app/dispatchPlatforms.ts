import type { SceneryItem } from '../core/layout';
import { sortOf } from '../core/scenery';

export interface DispatchStation {
  id: string;
  /** Every platform part that makes up this station. */
  parts: string[];
  x: number;
  y: number;
  h: number;
}

const isPlatform = (item: SceneryItem): boolean => {
  try {
    return sortOf(item.kind) === 'platform';
  } catch {
    return false;
  }
};

/**
 * Platform parts are laid end to end; one station is several of them. Parts on
 * the same side of the track, in one line and close together, are one station.
 */
export function stationsOf(scenery: readonly SceneryItem[]): DispatchStation[] {
  const left = scenery.filter(isPlatform);
  const stations: DispatchStation[] = [];
  while (left.length) {
    const first = left.shift()!;
    const members = [first];
    const h = first.pose.h;
    const ax = Math.cos(h);
    const ay = -Math.sin(h);
    let added = true;
    while (added) {
      added = false;
      for (let i = 0; i < left.length; ) {
        const one = left[i];
        const dh = Math.atan2(Math.sin(one.pose.h - h), Math.cos(one.pose.h - h));
        if (Math.abs(dh) > 0.08 || Math.cos(dh) < 0.9) {
          i++;
          continue;
        }
        const near = members.some((member) => {
          const dx = one.pose.x - member.pose.x;
          const dy = one.pose.y - member.pose.y;
          const along = dx * ax + dy * ay;
          const across = Math.abs(dx * -ay + dy * ax);
          return across < 20 && Math.abs(along) < 180;
        });
        if (near) {
          members.push(one);
          left.splice(i, 1);
          added = true;
        } else {
          i++;
        }
      }
    }
    const x = members.reduce((sum, one) => sum + one.pose.x, 0) / members.length;
    const y = members.reduce((sum, one) => sum + one.pose.y, 0) / members.length;
    stations.push({ id: members[0].id, parts: members.map((one) => one.id), x, y, h });
  }
  return stations;
}
