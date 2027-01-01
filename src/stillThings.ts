import * as THREE from 'three';
import { inTileOrder, tileOf } from './townTiles';

/**
 * Draws small things that never move (bike racks, hydrants, garage doors, fence posts, overhead wires)
 * only where they can be seen (decision 0305). Each kind is one object that covers the whole town, so
 * the graphics card was sent every one of them for a look at one street.
 *
 * The object stays as it is, but isn't drawn itself: a part of it for each block of the town is.
 * three.js skips the parts outside the view, and this hides those too far off to make out.
 */

/** How one kind looks from far away: beyond `from` metres it's drawn as `shape`, or not at all if there is none. */
export interface FarLook { from: number; shape?: THREE.BufferGeometry }

interface Part { object: THREE.Object3D & { geometry: THREE.BufferGeometry }; near: THREE.BufferGeometry; box: THREE.Box3; far?: FarLook }

/** Kinds with fewer triangles than this are left alone. */
const WORTH_IT = 2000;

export class StillThings {
  private readonly parts: Part[] = [];

  /** Draws everything repeated under `root` in blocks from now on. Call it once they're all in place. */
  add(root: THREE.Object3D, far?: FarLook): void {
    const found: (THREE.InstancedMesh | THREE.LineSegments)[] = [];
    root.traverse((o) => { if ((o instanceof THREE.InstancedMesh && worthIt(o)) || o instanceof THREE.LineSegments) found.push(o); });
    for (const whole of found) this.parts.push(...(whole instanceof THREE.InstancedMesh ? copiesInBlocks(whole) : linesInBlocks(whole)).map((part) => ({ ...part, far })));
  }

  /** For meshes under `root` that are in blocks already: hides each one further than `from` metres away. */
  hideFar(root: THREE.Object3D, from: number): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.computeBoundingBox();
      this.parts.push({ object: o, near: o.geometry, box: o.geometry.boundingBox!, far: { from } });
    });
  }

  /** Call every frame: hides what's too far from the camera to see, or draws its simpler shape. */
  update(camera: THREE.Vector3): void {
    for (const { object, near, box, far } of this.parts) {
      if (!far) continue;
      const away = box.distanceToPoint(camera) >= far.from;
      object.visible = !away || far.shape !== undefined;
      object.geometry = away && far.shape ? far.shape : near;
    }
  }
}

function worthIt({ geometry, count }: THREE.InstancedMesh): boolean {
  return ((geometry.index?.count ?? geometry.attributes.position.count) / 3) * count >= WORTH_IT;
}

/** Splits a repeated object by block, each part with its own copy of where its things stand. */
function copiesInBlocks(whole: THREE.InstancedMesh): Omit<Part, 'far'>[] {
  // Each one's place is in the last column of its matrix.
  const numbers = whole.instanceMatrix.array, at = Array.from({ length: whole.count }, (_, i) => ({ i, x: numbers[i * 16 + 12], z: numbers[i * 16 + 14] }));
  const matrix = new THREE.Matrix4(), colour = new THREE.Color();
  return inBlocks(whole, at, (these) => {
    const part = new THREE.InstancedMesh(whole.geometry, undefined, these.length);
    these.forEach(({ i }, k) => {
      whole.getMatrixAt(i, matrix);
      part.setMatrixAt(k, matrix);
      if (!whole.instanceColor) return;
      whole.getColorAt(i, colour);
      part.setColorAt(k, colour);
    });
    part.computeBoundingSphere();
    part.computeBoundingBox();
    return { object: part, near: whole.geometry, box: part.boundingBox! };
  });
}

/** Splits loose lines by block, by where each one starts. */
function linesInBlocks(whole: THREE.LineSegments): Omit<Part, 'far'>[] {
  const from = whole.geometry.attributes.position;
  const at = Array.from({ length: from.count / 2 }, (_, i) => ({ i, x: from.getX(i * 2), z: from.getZ(i * 2) }));
  return inBlocks(whole, at, (these) => {
    const points = these.flatMap(({ i }) => [0, 1].flatMap((end) => [from.getX(i * 2 + end), from.getY(i * 2 + end), from.getZ(i * 2 + end)]));
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeBoundingBox();
    return { object: new THREE.LineSegments(geometry), near: geometry, box: geometry.boundingBox! };
  });
}

function inBlocks<T extends { x: number; z: number }, O extends THREE.Mesh | THREE.LineSegments>(
  whole: THREE.Mesh | THREE.LineSegments, things: readonly T[], build: (these: T[]) => { object: O; near: THREE.BufferGeometry; box: THREE.Box3 },
): { object: O; near: THREE.BufferGeometry; box: THREE.Box3 }[] {
  const ordered = inTileOrder(things), parts: ReturnType<typeof build>[] = [];
  for (let start = 0, end = 0; start < ordered.length; start = end) {
    const block = tileOf(ordered[start]);
    while (end < ordered.length && tileOf(ordered[end]) === block) end++;
    const part = build(ordered.slice(start, end));
    follow(part.object, whole);
    parts.push(part);
  }
  // Not drawn itself. (Its parts are, as `visible = false` would hide them too.)
  whole.layers.disableAll();
  whole.add(...parts.map((p) => p.object));
  return parts;
}

/** Makes a part always look just like the object it came from, which the seasons may change. */
function follow(part: THREE.Mesh | THREE.LineSegments, whole: THREE.Mesh | THREE.LineSegments): void {
  part.name = `${whole.name}-part`;
  part.raycast = () => {}; // never picked by taps or clicks
  Object.defineProperties(part, {
    material: { get: () => whole.material },
    castShadow: { get: () => whole.castShadow, set: (on: boolean) => { whole.castShadow = on; } },
    receiveShadow: { get: () => whole.receiveShadow, set: (on: boolean) => { whole.receiveShadow = on; } },
  });
}
