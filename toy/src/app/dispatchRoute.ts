import { type Topology, portKey } from '../core/layout';
import { getDef } from '../core/pieces';
import type { Seg } from '../core/train';

export interface RouteTarget {
  piece: string;
  path?: number;
}

export interface Thrown {
  piece: string;
  state: number;
}

interface Prev {
  from: string;
  seg: Seg;
  throw?: Thrown;
}

const keyOf = ({ piece, path, dir }: Seg): string => `${piece}:${path}:${dir > 0 ? '+' : '-'}`;

/**
 * The turnouts and turntable places to set so that the train which reaches the
 * end of `start` runs on to the target. Breadth first, so it takes the nearest
 * way round; null when the target cannot be reached at all.
 */
export function routeTo(topo: Topology, start: Seg, target: RouteTarget): Thrown[] | null {
  const startKey = keyOf(start);
  const startPiece = topo.pieces.get(start.piece);
  const startState = startPiece && getDef(startPiece.def).states?.findIndex((open) => open.includes(start.path)) || -1;
  const startThrows: Thrown[] = startState >= 0 ? [{ piece: start.piece, state: startState }] : [];
  const isTarget = ({ piece, path }: Seg): boolean => piece === target.piece && (target.path === undefined || path === target.path);
  if (isTarget(start)) return startThrows;

  const seen = new Set<string>([startKey]);
  const prev = new Map<string, Prev>();
  const queue: Seg[] = [start];

  while (queue.length) {
    const seg = queue.shift()!;
    const piece = topo.pieces.get(seg.piece);
    const def = piece && getDef(piece.def);
    const track = def?.paths[seg.path];
    if (!piece || !def || !track) continue;
    const exit = seg.dir > 0 ? track.b : track.a;
    const next = topo.joints.get(portKey(seg.piece, exit));
    const there = next && topo.pieces.get(next.piece);
    if (!next || !there) continue;
    const ndef = getDef(there.def);
    ndef.paths.forEach((p, index) => {
      if (p.a !== next.port && p.b !== next.port) return;
      let throwIt: Thrown | undefined;
      if (ndef.places) throwIt = { piece: there.id, state: next.port };
      else if (ndef.states) {
        const state = ndef.states.findIndex((open) => open.includes(index));
        if (state < 0) return;
        throwIt = { piece: there.id, state };
      }
      const entersAtA = p.a === next.port;
      const nextSeg: Seg = { piece: there.id, path: index, dir: entersAtA ? 1 : -1 };
      const key = keyOf(nextSeg);
      if (seen.has(key)) return;
      seen.add(key);
      prev.set(key, { from: keyOf(seg), seg: nextSeg, throw: throwIt });
      queue.push(nextSeg);
    });
  }

  // Find the first key that reached the target, and walk back to the start.
  const endKey = [...prev.entries()].find(([, step]) => isTarget(step.seg))?.[0];
  if (!endKey) return null;
  const steps: Prev[] = [];
  for (let key = endKey; key !== startKey; ) {
    const step = prev.get(key);
    if (!step) return null;
    steps.unshift(step);
    key = step.from;
  }
  return [...startThrows, ...steps.flatMap((step) => (step.throw ? [step.throw] : []))];
}
