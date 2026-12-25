import * as THREE from 'three';

/** Only what's spread wider than this (metres), and made of at least this many triangles, is worth thinning. */
const WIDE = 150, HEAVY = 2000;

/**
 * While there's a fight on one street, the rest of the town needn't be drawn. Many things are one mesh
 * for the whole town (every bike rack, every bridge), so the graphics card is sent all of them to draw a
 * few. This keeps just the parts near the street, until `restore`.
 */
export class NearbyOnly {
  private readonly undo: (() => void)[] = [];
  private readonly seen = new Set<THREE.Object3D>();

  constructor(private readonly scene: THREE.Scene, private readonly x: number, private readonly z: number, private readonly reach: number) {}

  /** Thins everything that's there now. Call it again later for things that have loaded since. */
  thin(): void {
    this.scene.traverseVisible((o) => {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o instanceof THREE.BatchedMesh || this.seen.has(o)) return;
      const mesh = o as THREE.Mesh<THREE.BufferGeometry>;
      if (!mesh.geometry.getAttribute('position') || mesh.geometry.morphAttributes.position) return;
      this.seen.add(mesh);
      if (mesh instanceof THREE.InstancedMesh) this.thinInstances(mesh);
      else this.thinTriangles(mesh);
    });
  }

  restore(): void {
    for (const put of this.undo.splice(0)) put();
    this.seen.clear();
  }

  private near(x: number, z: number): boolean { return Math.abs(x - this.x) < this.reach && Math.abs(z - this.z) < this.reach; }

  /** A mesh of many copies keeps the copies nearby. */
  private thinInstances(mesh: THREE.InstancedMesh): void {
    // Those whose copies come and go as you look round are someone else's to look after.
    if (mesh.instanceMatrix.usage !== THREE.StaticDrawUsage || mesh.count * triangles(mesh.geometry) < HEAVY) return;
    const { instanceMatrix, instanceColor, count, geometry, boundingSphere, boundingBox } = mesh, m = new THREE.Matrix4(), kept: number[] = [];
    let wide = false;
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, m);
      m.premultiply(mesh.matrixWorld);
      if (this.near(m.elements[12], m.elements[14])) kept.push(i);
      else if (Math.hypot(m.elements[12] - this.x, m.elements[14] - this.z) > WIDE) wide = true;
    }
    if (!wide) return;
    const pick = <T extends THREE.InstancedBufferAttribute>(from: T): THREE.InstancedBufferAttribute => {
      const size = from.itemSize, Kind = from.array.constructor as new (n: number) => THREE.TypedArray, to = new Kind(Math.max(1, kept.length) * size);
      kept.forEach((i, k) => { for (let c = 0; c < size; c++) to[k * size + c] = from.array[i * size + c]; });
      return new THREE.InstancedBufferAttribute(to, size, from.normalized, from.meshPerAttribute);
    };
    let shape = geometry;
    if (Object.values(geometry.attributes).some((a) => a instanceof THREE.InstancedBufferAttribute)) {
      shape = share(geometry);
      for (const [name, a] of Object.entries(geometry.attributes)) if (a instanceof THREE.InstancedBufferAttribute) shape.setAttribute(name, pick(a));
    }
    const { visible } = mesh;
    mesh.geometry = shape;
    mesh.instanceMatrix = pick(instanceMatrix);
    mesh.instanceColor = instanceColor && pick(instanceColor);
    mesh.count = kept.length;
    mesh.boundingSphere = mesh.boundingBox = null;
    if (!kept.length) mesh.visible = false;
    this.undo.push(() => {
      Object.assign(mesh, { geometry, instanceMatrix, instanceColor, count, boundingSphere, boundingBox });
      if (!kept.length) mesh.visible = visible;
      if (shape !== geometry) shape.dispose();
    });
  }

  /** One big shape keeps its triangles nearby. */
  private thinTriangles(mesh: THREE.Mesh<THREE.BufferGeometry>): void {
    const { geometry, visible } = mesh, count = triangles(geometry);
    // The ground and what's laid on it casts no shadow, and is already only drawn where it's in view (GroundBlocks).
    if (!mesh.castShadow || geometry.groups.length || geometry.drawRange.count !== Infinity || count < HEAVY) return;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (geometry.boundingSphere!.radius * mesh.matrixWorld.getMaxScaleOnAxis() < WIDE) return;
    const p = geometry.getAttribute('position'), index = geometry.index, kept: number[] = [], at = new THREE.Vector3(), first = geometry.drawRange.start / 3;
    const corner = (i: number) => (index ? index.getX(i) : i);
    for (let t = first; t < first + count; t++) {
      const a = corner(t * 3), b = corner(t * 3 + 1), c = corner(t * 3 + 2);
      // Any corner nearby will do, so big triangles aren't lost.
      if ([a, b, c].some((i) => { at.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); return this.near(at.x, at.z); })) kept.push(a, b, c);
    }
    if (kept.length / 3 > count * 0.7) return;
    const shape = share(geometry);
    shape.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1));
    mesh.geometry = shape;
    if (!kept.length) mesh.visible = false;
    this.undo.push(() => {
      mesh.geometry = geometry;
      if (!kept.length) mesh.visible = visible;
      // Disposing of it would drop the shared points from the graphics card too, but only until they're next drawn.
      shape.dispose();
    });
  }
}

const triangles = (g: THREE.BufferGeometry) => Math.floor(Math.min(g.drawRange.count, (g.index ?? g.getAttribute('position')).count) / 3);

/** The same shape, sharing its points. */
function share(from: THREE.BufferGeometry): THREE.BufferGeometry {
  const to = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(from.attributes)) to.setAttribute(name, a);
  to.setIndex(from.index);
  for (const g of from.groups) to.addGroup(g.start, g.count, g.materialIndex);
  to.boundingSphere = from.boundingSphere;
  to.boundingBox = from.boundingBox;
  return to;
}
