/** A three-finger pan is under way. The tools stand aside and let the table slide. */
export const forcedPan = {
  active: false,
  /** After the last finger lifts, a stray click from that gesture is not a tap. */
  quietUntil: 0,
  /** Each completed pan makes earlier taps stale. */
  epoch: 0,
};
