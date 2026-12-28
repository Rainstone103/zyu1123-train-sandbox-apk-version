import * as THREE from 'three';
import type { Pose } from '../../core/math';
import { CROWD_STREET, STREET } from '../scenery/kit/sheet';
import type { Model } from './build';
import { CROWD_INK, INK } from './ink';
import { placeAt } from './look';

/** Something on the table: what it looks like, where it is, and how it is stretched and turned about its origin, if at all. */
export interface Placed {
  id: string;
  model: Model;
  pose: Pose;
  fit?: THREE.Matrix4;
  /** Too thin for a shadow of its own to show. */
  flat?: boolean;
}

/** What draws many copies at a time of what is made of each material. */
const CROWDED = new Map<THREE.Material, THREE.Material>([[INK, CROWD_INK], [STREET, CROWD_STREET]]);

const holder = new THREE.Object3D();

/** Many things on the table, of which there are far fewer different ones. Those that are alike are drawn together. */
export class Crowd {
  readonly group = new THREE.Group();
  /** For each model, the mesh that draws every copy of it, and what each copy is. */
  private readonly meshes = new Map<Model, { mesh: THREE.InstancedMesh; owners: string[] }>();

  show(things: Placed[]): void {
    const copies = new Map<Model, Placed[]>();
    for (const thing of things) {
      const alike = copies.get(thing.model);
      if (alike) alike.push(thing);
      else copies.set(thing.model, [thing]);
    }
    for (const [model, { mesh }] of this.meshes) {
      if (!copies.has(model)) this.drop(model, mesh);
    }
    for (const [model, alike] of copies) {
      let mesh = this.meshes.get(model)?.mesh;
      if (mesh && mesh.instanceMatrix.count < alike.length) {
        this.drop(model, mesh);
        mesh = undefined;
      }
      if (!mesh) {
        // with some room to grow, so that adding a tree does not mean starting over
        const room = Math.ceil(alike.length * 1.25) + 4;
        mesh = new THREE.InstancedMesh(model.geometry, CROWDED.get(model.material) ?? model.material, room);
        mesh.castShadow = !alike[0].flat;
        mesh.receiveShadow = true;
        const { geometry, casts } = model;
        if (casts !== undefined) {
          mesh.onBeforeShadow = () => geometry.setDrawRange(0, casts);
          mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
        }
        this.group.add(mesh);
      }
      const target = mesh;
      alike.forEach(({ pose, fit }, i) => {
        placeAt(holder, pose);
        holder.updateMatrix();
        if (fit) holder.matrix.multiply(fit);
        target.setMatrixAt(i, holder.matrix);
      });
      target.count = alike.length;
      target.instanceMatrix.needsUpdate = true;
      target.computeBoundingSphere();
      this.meshes.set(model, { mesh: target, owners: alike.map(({ id }) => id) });
    }
  }

  /** What a copy drawn by one of the meshes is. */
  owner(mesh: THREE.Object3D, copy: number | undefined): string | null {
    if (copy === undefined) return null;
    for (const entry of this.meshes.values()) if (entry.mesh === mesh) return entry.owners[copy] ?? null;
    return null;
  }

  has(id: string): boolean {
    return [...this.meshes.values()].some(({ owners }) => owners.includes(id));
  }

  dispose(): void {
    for (const [model, { mesh }] of this.meshes) this.drop(model, mesh);
  }

  /** The model is shared, and stays. Only the list of places goes. */
  private drop(model: Model, mesh: THREE.InstancedMesh): void {
    this.group.remove(mesh);
    mesh.dispose();
    this.meshes.delete(model);
  }
}
