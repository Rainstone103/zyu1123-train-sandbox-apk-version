/**
 * What happens within a frame has to be heard at the right time, or the knocks
 * of the wheels would come in clusters, sixty times a second. So the sounds
 * run a little behind the pictures, on a clock that goes evenly even if the
 * frames do not.
 */

/** Seconds that the sounds are ahead of what the audio is playing, so that there is still time to put them in. */
const LEAD = 0.04;
/** If it is further off than this, something has been held up for long, and it starts afresh. */
const LOST = 0.1;
/** The part of what it is off by that it makes up for in a frame. */
const PULL = 0.1;

export class Clock {
  private now = 0;
  private from = 0;
  private to = 0;

  /** Another step is over, `dt` seconds after the one before. `now` is what the clock of the audio shows. */
  step(dt: number, now: number): void {
    this.now = now;
    this.from = this.to;
    this.to += dt;
    const off = now + LEAD - this.to;
    if (Math.abs(off) > LOST) {
      this.to = now + LEAD;
      this.from = this.to - dt;
    } else this.to += off * PULL;
  }

  /** When to play what happened after so much of the step, from 0 to 1. */
  readonly at = (when: number): number => Math.max(this.now, this.from + (this.to - this.from) * when);
}
