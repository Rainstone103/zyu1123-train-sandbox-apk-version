/**
 * In which country the thing stands that is being made just now. Much of what
 * a railway and a town need is alike in Japan and in China, but for what is
 * written on it, a few colours, and the side of the road that one drives on.
 */

let china = false;
/** How many times somebody has asked, so that a drawing can tell whether the answer matters to it. */
let asked = 0;

/** Make something as it stands in China. */
export function inChina<T>(make: () => T): T {
  const before = china;
  china = true;
  try {
    return make();
  } finally {
    china = before;
  }
}

/** The first in Japan, the second in China. */
export function here<T>(japan: T, chinese: T): T {
  asked++;
  return china ? chinese : japan;
}

/** Do this, and tell whether it would have come out another way in the other country. */
export function dependsOnCountry(work: () => void): boolean {
  const before = asked;
  work();
  return asked > before;
}
