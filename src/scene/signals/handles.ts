import * as THREE from 'three';
import type { SceneryItem } from '../../core/layout';
import { grainAt } from '../camera/framing';
import { headOf } from './model';
import { isFar } from './symbols';

/** How far beside a signal, in pixels, a click still counts as one on it, and in millimetres from close by. */
const [PIXELS, MM] = [9, 3.5];

const [foot, head, nearest] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** What the mouse can take hold of: every signal from its foot to its head. It is never drawn. */
export class Handles extends THREE.Object3D {
  signals: readonly SceneryItem[] = [];
  /** The height of the window in pixels. */
  height = 1;

  override raycast({ ray, camera }: THREE.Raycaster, hits: THREE.Intersection[]): void {
    this.signals.forEach(({ kind, pose }, instanceId) => {
      foot.set(pose.x, pose.z, -pose.y);
      head.set(pose.x, pose.z + headOf(kind), -pose.y);
      const grain = grainAt(camera as THREE.PerspectiveCamera, foot, this.height);
      const reach = Math.max(MM, PIXELS * grain);
      const beside = Math.sqrt(ray.distanceSqToSegment(foot, head, nearest));
      if (beside > reach) return;
      // from far off its symbol lies on top of everything, and whoever points at one means it, and not the post of another in front of it
      const atFoot = ray.distanceToPoint(foot);
      const distance = !isFar(grain) ? ray.origin.distanceTo(nearest) : atFoot < reach ? atFoot : reach + beside;
      hits.push({ distance, point: nearest.clone(), object: this, instanceId });
    });
  }

  owner(_: THREE.Object3D, copy: number | undefined): string | null {
    return copy === undefined ? null : (this.signals[copy]?.id ?? null);
  }

  has(id: string): boolean {
    return this.signals.some((signal) => signal.id === id);
  }
}
