import * as THREE from 'three';

/**
 * Draws the big pieces that cover the whole town (the land, streets, curbs, sidewalks, paths and so
 * on) only where they're in view (decision 0227). Each is one mesh, so the graphics card was sent all
 * of it for a look at one corner.
 *
 * The mesh stays as it is, but its triangles are put in order block by block, and it isn't drawn
 * itself: every frame a few stretches of the same numbers are, those of the blocks in view. The
 * blocks follow a curve on which neighbours are mostly next to each other, so a few stretches are
 * enough, and a view of the whole town is one.
 */

/** Size of a block (m). */
const BLOCK = 250;
/** Meshes with fewer triangles than this are left alone. */
const WORTH_IT = 8000;
/** The most stretches one mesh is drawn in: each costs a little to draw. Past this, the smallest gaps between them are drawn too. */
const MOST_STRETCHES = 8;
/** A gap with fewer triangles than this is always drawn: it's cheaper than another stretch. */
const SMALL_GAP = 1500;
/** Blocks a side in the curve's square: 32 km, many times the town. */
const SIDE = 128;

/** A block's box and its triangles' place in the mesh's index, in corners. */
interface Block { box: THREE.Box3; start: number; end: number }
interface Whole { blocks: Block[]; stretches: THREE.Mesh[] }
export type Stretch = [start: number, end: number];

export class GroundBlocks {
  private readonly wholes: Whole[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly view = new THREE.Matrix4();

  /**
   * Draws every big mesh in `root` in blocks from now on. Leaves out those that cast shadows, which
   * may fall into view from outside it. Call it when they're finished, before anything has read part
   * of their triangles.
   */
  add(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    const found: THREE.Mesh[] = [];
    root.traverse((o) => { if (o instanceof THREE.Mesh && fits(o)) found.push(o); });
    for (const mesh of found) this.wholes.push(inBlocks(mesh));
  }

  /** Call every frame, once the camera is where it will be: picks what's drawn. */
  update(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { blocks, stretches } of this.wholes) {
      const drawn = stretchesOf(blocks.filter((b) => this.frustum.intersectsBox(b.box)));
      stretches.forEach((mesh, i) => {
        mesh.visible = i < drawn.length;
        if (mesh.visible) mesh.geometry.setDrawRange(drawn[i][0], drawn[i][1] - drawn[i][0]);
      });
    }
  }
}

function fits(mesh: THREE.Mesh): boolean {
  if (mesh instanceof THREE.InstancedMesh || mesh.castShadow || Array.isArray(mesh.material)) return false;
  const { index, attributes, drawRange } = mesh.geometry;
  const corners = index?.count ?? attributes.position?.count ?? 0;
  return corners >= WORTH_IT * 3 && drawRange.count === Infinity && mesh.matrixWorld.equals(new THREE.Matrix4());
}

/** Puts a mesh's triangles in order of their blocks, keeping their order within each, and hands its drawing over to a few stretches. */
function inBlocks(mesh: THREE.Mesh): Whole {
  const { geometry } = mesh, position = geometry.getAttribute('position');
  if (!geometry.index) geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: position.count }, (_, i) => i), 1));
  const index = geometry.index!, corners = index.array, was = corners.slice(), triangles = index.count / 3;
  // There are over a million triangles, so this works on plain numbers.
  const blockOf = new Uint32Array(triangles), sizes = new Map<number, number>();
  for (let t = 0; t < triangles; t++) {
    const a = was[t * 3], b = was[t * 3 + 1], c = was[t * 3 + 2];
    const place = curvePlace(Math.floor((position.getX(a) + position.getX(b) + position.getX(c)) / 3 / BLOCK), Math.floor((position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3 / BLOCK));
    blockOf[t] = place;
    sizes.set(place, (sizes.get(place) ?? 0) + 3);
  }
  const blocks = new Map<number, Block>(), at = new THREE.Vector3();
  let start = 0;
  for (const place of [...sizes.keys()].sort((a, b) => a - b)) {
    blocks.set(place, { box: new THREE.Box3(), start, end: start });
    start += sizes.get(place)!;
  }
  for (let t = 0; t < triangles; t++) {
    const block = blocks.get(blockOf[t])!;
    for (let k = 0; k < 3; k++) {
      const corner = was[t * 3 + k];
      corners[block.end++] = corner;
      block.box.expandByPoint(at.set(position.getX(corner), position.getY(corner), position.getZ(corner)));
    }
  }
  index.needsUpdate = true;

  const stretches = Array.from({ length: Math.min(MOST_STRETCHES, blocks.size) }, () => stretchOf(mesh));
  mesh.add(...stretches);
  // Not drawn itself. (Its stretches are, as `visible = false` would hide them too.)
  mesh.layers.disableAll();
  return { blocks: [...blocks.values()], stretches };
}

/** A mesh that draws part of another one's numbers, always looking just like it. */
function stretchOf(whole: THREE.Mesh): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.geometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(whole.geometry.index);
  const mesh = new THREE.Mesh(geometry, whole.material);
  mesh.name = `${whole.name}-stretch`;
  mesh.renderOrder = whole.renderOrder;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  Object.defineProperties(mesh, {
    material: { get: () => whole.material },
    receiveShadow: { get: () => whole.receiveShadow, set: (on: boolean) => { whole.receiveShadow = on; } },
  });
  return mesh;
}

/** The fewest worthwhile stretches that cover these blocks, which are in order. */
export function stretchesOf(blocks: readonly { start: number; end: number }[]): Stretch[] {
  const out: Stretch[] = [];
  for (const { start, end } of blocks) {
    const last = out[out.length - 1];
    if (last && start - last[1] <= SMALL_GAP * 3) last[1] = end;
    else out.push([start, end]);
  }
  while (out.length > MOST_STRETCHES) {
    let at = 1;
    for (let i = 2; i < out.length; i++) if (out[i][0] - out[i - 1][1] < out[at][0] - out[at - 1][1]) at = i;
    out[at - 1][1] = out[at][1];
    out.splice(at, 1);
  }
  return out;
}

/** A block's place along a Hilbert curve, on which blocks next to each other are near each other on the map. */
export function curvePlace(column: number, row: number): number {
  let x = Math.min(SIDE - 1, Math.max(0, column + SIDE / 2)), y = Math.min(SIDE - 1, Math.max(0, row + SIDE / 2)), place = 0;
  for (let s = SIDE / 2; s >= 1; s /= 2) {
    const rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0;
    place += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) {
        x = SIDE - 1 - x;
        y = SIDE - 1 - y;
      }
      [x, y] = [y, x];
    }
  }
  return place;
}
