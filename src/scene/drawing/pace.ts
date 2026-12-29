/**
 * How finely to draw, and how often.
 *
 * Lines are at their best if a picture is worked out in twice as many pixels
 * as the page has along each side, which is four times the work. Not every
 * computer can do that sixty times a second. So the pictures are watched all
 * along: when they come late, they get coarser, and when all is calm, finer.
 *
 * The time that the graphics card needs is only a hint. A card with little to
 * do slows down to save power, and takes longer than it would have to.
 */

/** Pixels that are worked out for each pixel of the screen, along a side, but not more than so many for each pixel of the page. */
const STEPS = [2, 1.5, 1.25, 1, 0.8, 0.6];
const FINEST = 2;

/** Sixty pictures a second are enough, on a screen that could show more. In milliseconds, and with a little to spare. */
const SMOOTH = 17;
/** After pictures have come late, the card is to be busy for this part of the time. */
const EASY = 0.7;
/** With no more than so many times the time there is, a picture is only a little late, and the next coarser one will do. */
const LITTLE = 1.25;
/** A finer picture is worth a try as long as it does not look as if it took so many times the time there is. */
const HOPELESS = 1.5;

/** The pictures of so many milliseconds are judged together, and not fewer than so many unless it takes very long. */
const SPELL = 400;
const FEW = 8;
const LONG = 1500;
/** All has to be calm for so long before anything gets finer. */
const CALM = 2500;
/** This part of the pictures may be late, and nobody minds. What is more than that adds up, and so many milliseconds are too much. */
const SPARE = 1 / 30;
const TOO_MUCH = 80;
/** How long to wait after a try that went wrong. It doubles each time. */
const WAIT = 20_000;

/** There is a new picture at one of so many refreshes of the screen at least. */
const RAREST = 4;
/** No screen takes longer than so many milliseconds from one refresh to the next. */
const SLOWEST = 24;

/** What a computer can do that nobody knows anything about: so many million pixels in a picture. */
const UNKNOWN = 5;

const middle = (values: number[]): number => values.sort((a, b) => a - b)[values.length >> 1];
const sum = (values: number[]): number => values.reduce((all, one) => all + one, 0);

export class Pace {
  /** Pixels to work out for each pixel of the page, along a side. */
  fineness = 1;
  /** Millions of pixels in a picture that this computer can be trusted with. */
  trust: number;

  /** The page, in its own pixels, and how many the screen has to each of them. */
  private page = { width: 0, height: 0, screen: 1 };

  /** Milliseconds between one time that the screen shows something new and the next, and at which of them there is a new picture. */
  private tick = 1000 / 60;
  private every = 1;
  private lastTick = -Infinity;
  private lastPicture = -Infinity;

  /** What there is to judge by: how long after the last one each picture came, how long the card took, and how often the screen was ready. */
  private gaps: number[] = [];
  private times: number[] = [];
  private ticks: number[] = [];
  private calm = 0;
  private missed = 0;
  /** Something more demanding is being tried, after so many million pixels went well, or may be tried again from then on. */
  private trying = false;
  private proven = 0;
  private wait = WAIT;
  private again = -Infinity;

  constructor(trust = UNKNOWN) {
    this.trust = trust > 0.1 && trust < 100 ? trust : UNKNOWN;
  }

  /** Say how large the page is, and how many pixels the screen has to each of its own. */
  fit(width: number, height: number, screen: number): void {
    const { page } = this;
    if (width === page.width && height === page.height && screen === page.screen) return;
    this.page = { width, height, screen };
    this.start(this.finest());
    [this.trying, this.wait, this.again] = [false, WAIT, -Infinity];
  }

  /** The card was busy for so many milliseconds with a picture. */
  took(time: number): void {
    this.times.push(time);
  }

  /** The screen was ready for something new at this time. Is it to be the next picture? If nothing has moved for a while, it does not `follow` the last one. */
  due(now: number, follows: boolean): boolean {
    if (follows) this.listen(now - this.lastTick);
    this.lastTick = now;
    const gap = now - this.lastPicture;
    if (gap < (this.every - 0.5) * this.tick) return false;
    this.lastPicture = now;
    // while the window is hidden, nothing is drawn at all
    if (!follows || gap > LONG) return true;
    this.gaps.push(gap);
    const spell = sum(this.gaps);
    if (spell >= (this.gaps.length < FEW ? LONG : SPELL)) this.judge(now);
    return true;
  }

  /** Find out how often the screen can show something new. It may often be kept from it, so the shortest times tell. */
  private listen(gap: number): void {
    if (gap < 2 || gap > 100 || this.ticks.push(gap) < 30) return;
    const ticks = this.ticks.sort((a, b) => a - b);
    this.tick = Math.min(this.tick, middle(ticks.filter((tick) => tick < 1.2 * ticks[2])));
    this.ticks = [];
  }

  private judge(now: number): void {
    const { gaps, times, every, tick } = this;
    const spell = sum(gaps);
    const usual = middle(gaps);
    // which part of its time a picture was late, but not more than all of it: what takes very long has other reasons
    const late = sum(gaps.map((gap) => Math.min(gap / (every * tick), 2) - 1)) / gaps.length;
    // whatever the card says, it cannot need longer for a picture than it takes from one to the next
    const time = times.length ? Math.min(middle(times), usual) : null;
    this.gaps = [];
    this.times = [];
    this.calm = late < 0.1 ? this.calm + spell : 0;
    this.missed = Math.max(this.missed + (late - SPARE) * spell, 0);
    if (this.missed > TOO_MUCH) {
      this.calm = this.missed = 0;
      // a screen that is to save power may have a slower pace than the usual sixty times a second, but it is an even one
      const own = tick > 16 && usual < SLOWEST * every && spell < 1.03 * usual * gaps.length;
      if (own && (time ?? 0) < 0.9 * usual) this.tick = usual / every;
      // and it is not always the card that keeps a picture waiting
      else if ((time ?? Infinity) > 0.6 * every * tick) this.less(now, time ?? usual);
    } else if (this.calm >= CALM && this.missed === 0) this.more(now, time ?? every * tick);
  }

  /** Too much: first fewer pictures, if the screen shows more than it takes, then coarser ones, and in the end fewer again. */
  private less(now: number, time: number): void {
    const { trying } = this;
    if (trying) {
      this.trying = false;
      this.again = now + this.wait;
      this.wait *= 2;
    }
    if (this.every < this.enough) {
      this.every++;
      return this.start(this.fineness);
    }
    const size = this.size(this.fineness);
    this.trust = trying && this.proven < size ? this.proven : size * (time > LITTLE * this.time ? (EASY * this.time) / time : 0.95);
    const coarser = this.finest();
    if (coarser === this.fineness) this.every = Math.min(Math.max(this.every + 1, Math.ceil(time / (0.9 * this.tick))), RAREST);
    this.start(coarser);
  }

  /** There may be time to spare. */
  private more(now: number, time: number): void {
    // the last try has gone well
    if (this.trying) [this.trying, this.wait] = [false, WAIT];
    this.proven = this.size(this.fineness);
    if (this.every > this.enough) {
      if (now < this.again || time > HOPELESS * (this.every - 1) * this.tick) return;
      this.every--;
    } else {
      const { steps } = this;
      const finer = steps[steps.indexOf(this.fineness) - 1];
      if (!finer) return;
      const sure = (this.size(this.fineness) * EASY * this.time) / time;
      const next = this.size(finer);
      if (sure >= next) {
        this.trust = Math.max(this.trust, sure);
        return this.start(this.finest());
      }
      if (now < this.again || next > (sure * HOPELESS) / EASY) return;
      this.trust = next;
    }
    this.trying = true;
    this.start(this.finest());
  }

  /** Go on from here, and judge afresh. */
  private start(fineness: number): void {
    this.fineness = fineness;
    [this.gaps, this.times, this.calm, this.missed] = [[], [], 0, 0];
  }

  /** At every how many of its refreshes the screen still gets sixty pictures a second. */
  private get enough(): number {
    return Math.max(1, Math.floor(SMOOTH / this.tick));
  }

  /** The time there is for a picture then. */
  private get time(): number {
    return this.enough * this.tick;
  }

  /** What can be chosen from, the finest first. */
  private get steps(): number[] {
    return STEPS.map((step) => step * this.page.screen).filter((fineness) => fineness <= FINEST);
  }

  /** How many pixels there are to work out, in millions. */
  private size(fineness: number): number {
    return (this.page.width * this.page.height * fineness ** 2) / 1e6;
  }

  /** The most that the computer can be trusted with, or the least there is. */
  private finest(): number {
    const { steps } = this;
    return steps.find((fineness) => this.size(fineness) <= this.trust) ?? steps[steps.length - 1];
  }
}
