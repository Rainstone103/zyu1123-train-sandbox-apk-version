import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type PieceDef, getDef } from '../../core/pieces';
import { Assembly, type Model } from '../drawing/build';
import { TRACK } from '../drawing/look';
import { bed } from './beds';
import { rails } from './rails';
import { carry } from './structures';
import { box, sweep } from './sweep';

/** A solid with nothing on it but where it is and which way it faces, so that it can be joined with others like it. */
function solidOnly(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  out.setIndex(g.index ?? Array.from({ length: g.attributes.position.count }, (_, i) => i));
  return out;
}

export interface TrackModel {
  /** Everything there is of the piece. */
  model: Model;
  /** Its bed, its rails and the outside of what carries it, without their paint, for a piece that is held or picked out. */
  shape: THREE.BufferGeometry;
  /** A piece with points in it: a stripe between the rails along each of its paths, to show which way the points lie. */
  ways: THREE.BufferGeometry[];
}

/** A line of paint along the middle of every way through a set of points. */
function stripes({ states, form, paths }: PieceDef): THREE.BufferGeometry[] {
  if (!states) return [];
  const paint = box(1.3, TRACK.sleeperTop + 0.05, TRACK.sleeperTop + 0.35);
  // where two ways part, it ends before it comes to the next piece
  const crossed = form === 'slip' || form === 'scissors';
  return paths.map((path) => sweep(path, paint, 8, crossed ? path.len - 8 : path.len * 0.84));
}

function build(def: PieceDef): TrackModel {
  const kit = new Assembly();
  const outline = [...bed(kit, def), ...rails(kit, def), ...carry(kit, def)];
  return { model: kit.model(), shape: mergeGeometries(outline.map(solidOnly)), ways: stripes(def) };
}

const cache = new Map<string, TrackModel>();

/** The model of a kind of piece, in the piece's own frame. Built once and shared by every copy on the table. */
export function trackModel(defId: string): TrackModel {
  let model = cache.get(defId);
  if (!model) {
    model = build(getDef(defId));
    cache.set(defId, model);
  }
  return model;
}
