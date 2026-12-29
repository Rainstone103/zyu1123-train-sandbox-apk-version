/**
 * A model takes some milliseconds to make, and a table that has just been put
 * up may need a hundred of them. Whoever needs any leaves a job here, and a
 * little of the work is done before each picture, so that the page never
 * stands still for all of it.
 */

/** So many milliseconds may go into it before each picture. What has been begun is finished all the same. */
const SHARE = 12;

/** Does a little of its work whenever it is called, and says whether there is more. */
type Job = () => boolean;

/** Those that are not done, the oldest first. */
const jobs = new Set<Job>();
let left = SHARE;

/** Go on with a job while there is time, and say whether there is more to do. */
function goOn(job: Job): boolean {
  while (left > 0) {
    const start = performance.now();
    const more = job();
    left -= performance.now() - start;
    if (!more) return false;
  }
  return true;
}

export const workshop = {
  /** Is there anything left to do? Pictures come late then, whatever the graphics card can do. */
  get busy(): boolean {
    return jobs.size > 0;
  },
  /** Have something done: at once if that does not take long, and as much as is left of it before the next pictures. What comes back calls it off. */
  take(job: Job): () => void {
    if (jobs.size || goOn(job)) jobs.add(job);
    return () => void jobs.delete(job);
  },
  /** To be called before every picture. Returns whether there is anything left to do. */
  work(): boolean {
    left = SHARE;
    for (const job of jobs) {
      if (goOn(job)) break;
      jobs.delete(job);
    }
    left = SHARE;
    return jobs.size > 0;
  },
};
