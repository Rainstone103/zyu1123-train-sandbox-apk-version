import * as THREE from 'three';
import { compose } from '../../core/math';
import { pathPoseAt } from '../../core/path';
import type { Stretch } from '../../core/traffic';
import { TRACK } from '../drawing/look';

/** From one arrow to the next. */
const PITCH = 24;
/** They lie on the rails, so close behind one another that they make one band seen from the other end of the table. */
const LEVEL = TRACK.railTop + 0.5;
/** The outline of an arrow, whose arms lie back from its point: how far ahead each corner is, and how far to the left. */
const [AHEAD, WIDE, THICK] = [6, 5.6, 17];
const CORNERS = [[AHEAD, 0], [AHEAD - WIDE, WIDE], [AHEAD - WIDE - THICK, WIDE], [AHEAD - THICK, 0], [AHEAD - WIDE - THICK, -WIDE], [AHEAD - WIDE, -WIDE]] as const;
const FACES = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5];

/** Arrows along a line, the way that it is gone over. */
export function chevrons(line: readonly Stretch[]): THREE.BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  /** To the next arrow from where a stretch begins. */
  let ahead = PITCH / 2;
  for (const { piece, path, from, to } of line) {
    const way = Math.sign(to - from);
    const length = Math.abs(to - from);
    for (; ahead < length; ahead += PITCH) {
      const { x, y, z, h } = compose(piece.pose, pathPoseAt(path, from + way * ahead));
      const [along, across] = [Math.cos(h) * way, Math.sin(h) * way];
      index.push(...FACES.map((corner) => position.length / 3 + corner));
      for (const [a, b] of CORNERS) position.push(x + along * a - across * b, z + LEVEL, -(y + across * a + along * b));
    }
    ahead -= length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}
