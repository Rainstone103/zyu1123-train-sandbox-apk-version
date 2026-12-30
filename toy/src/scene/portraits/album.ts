import { useEffect, useSyncExternalStore } from 'react';
import type * as THREE from 'three';

/** The pictures that have been taken for the shed and for the parts box, and those that somebody is waiting for. */

/** What stands before the camera. */
export interface Sitting {
  model: THREE.Object3D;
  /** The spots that have to be in the picture. */
  corners: THREE.Vector3[];
  /** Which way the camera stands from it. */
  from: THREE.Vector3;
  /** Put it away again. */
  clear(): void;
}

/** A picture to be taken. */
export interface Shot {
  /** Its size in CSS pixels. */
  size: readonly [width: number, height: number];
  /** Get everything ready. That takes longer than a frame may, so it is done a little at a time. */
  sit(): Generator<void, Sitting>;
}

/** The pictures taken so far, as addresses for <img>. */
const taken = new Map<string, string>();
const wanted = new Map<string, Shot>();
const watchers = new Set<() => void>();
/** Called when there is something to do in the studio. */
let ring: () => void = () => undefined;

const watch = (changed: () => void): (() => void) => {
  watchers.add(changed);
  return () => watchers.delete(changed);
};

/** The picture of this name, or null while it is being taken. `shot` says how that is done, and is only asked if it has to be. */
export function usePicture(name: string, shot: () => Shot): string | null {
  const picture = useSyncExternalStore(watch, () => taken.get(name) ?? null);
  useEffect(() => {
    if (taken.has(name)) return;
    const asked = shot();
    wanted.set(name, asked);
    ring();
    return () => {
      // nobody is looking any more, unless it is already in the camera
      if (wanted.get(name) === asked) wanted.delete(name);
    };
    // the name says all there is to know about the shot
  }, [name]);
  return picture;
}

/** What the studio does with it. */
export const album = {
  /** Say what is to be done when there is work, or null when nobody is there to do it. */
  onRing(call: (() => void) | null): void {
    ring = call ?? (() => undefined);
    if (call && wanted.size) call();
  },
  /** Whether anybody is waiting for a picture. */
  get waiting(): boolean {
    return wanted.size > 0;
  },
  /** The next picture that somebody is waiting for. */
  next(): [name: string, shot: Shot] | null {
    const first = wanted.entries().next().value ?? null;
    if (first) wanted.delete(first[0]);
    return first;
  },
  add(name: string, picture: string): void {
    taken.set(name, picture);
    for (const changed of watchers) changed();
  },
};
