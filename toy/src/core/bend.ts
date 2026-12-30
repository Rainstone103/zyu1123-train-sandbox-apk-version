import { type Pose, compose, pose } from './math';

/** What a curve asks of the vehicles that go round it, and how tight a curve a train can take. */

/** A vehicle as seen from above: a box on two bogies. */
export interface Box {
  length: number;
  width: number;
  /** Distance from the end that leads to the bogie pivot there, and from the other end to the other pivot. */
  insets: readonly [lead: number, trail: number];
}

/** The spot on a circle round the origin that lies `s` along it, facing along it. It bends to the left. */
const onCircle = (radius: number, s: number): Pose => {
  const turn = s / radius;
  return pose(radius * Math.sin(turn), -radius * Math.cos(turn), turn);
};

/** Where a vehicle is on a circle with its front end `head` along it: the middle of its front, facing forwards. */
function frontOn(radius: number, { length, insets: [lead, trail] }: Box, head: number): Pose {
  const [a, b] = [onCircle(radius, head - lead), onCircle(radius, head - length + trail)];
  const h = Math.atan2(a.y - b.y, a.x - b.x);
  return pose(a.x + lead * Math.cos(h), a.y + lead * Math.sin(h), h);
}

/** The end of a vehicle that tapers to a long nose, so that it is nowhere near as wide out there as between its bogies. */
export type Nose = 'lead' | 'trail';

/** How far a vehicle reaches from the middle of its track on a curve, to whichever side is the worse. A nose is left out of it. */
export function reachOn(radius: number, { length, width, insets: [lead, trail] }: Box, nose?: Nose): number {
  const half = (length - lead - trail) / 2;
  const axis = Math.sqrt(radius ** 2 - half ** 2); // from the middle of the circle to that of the vehicle
  const overhang = nose === 'lead' ? trail : nose === 'trail' ? lead : Math.max(lead, trail);
  return Math.max(radius - axis + width / 2, Math.hypot(axis + width / 2, half + overhang) - radius);
}

/** How deep the corners of two coupled vehicles would be in one another on a curve. Negative if there is room between them. */
export function pinchOn(radius: number, front: Box, rear: Box, gap: number): number {
  const first = frontOn(radius, front, 0);
  const second = frontOn(radius, rear, -front.length - gap);
  // the corners on the inside of the curve are those that come near to each other
  const corner = compose(second, pose(0, rear.width / 2));
  const [dx, dy] = [corner.x - first.x, corner.y - first.y];
  return dx * Math.cos(first.h) + dy * Math.sin(first.h) + front.length;
}

/** No vehicle may reach further from its track than this on any curve, or it would brush against what stands beside it. */
export const REACH = 18.2;
/** How deep the corners of two vehicles may be in one another before it shows. */
const PINCH = 4;

/** A vehicle of a train, and the gap to the one behind it. */
export type Coupled = Box & { gap: number; nose?: Nose };

/** The first of these radii, which go from tight to wide, that a train gets round. The last of them if it is none before that. */
export function leastOf(radii: readonly number[], train: readonly Coupled[]): number {
  const fits = (radius: number): boolean =>
    train.every((car, i) => {
      const next = train[i + 1];
      return reachOn(radius, car, car.nose) <= REACH && (!next || pinchOn(radius, car, next, car.gap) <= PINCH);
    });
  return radii.find(fits) ?? radii[radii.length - 1];
}
