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
    for (const mesh of found) this.wholes.push(...inBlocks(mesh));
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
  if (mesh instanceof THREE.InstancedMesh || mesh.castShadow) return false;
  const { index, attributes, drawRange } = mesh.geometry;
  if (!(attributes.position instanceof THREE.BufferAttribute) || attributes.position.normalized) return false;
  const corners = index?.count ?? attributes.position.count;
  return corners >= WORTH_IT * 3 && drawRange.count === Infinity && mesh.matrixWorld.equals(new THREE.Matrix4());
}

/** Puts a mesh's triangles in order of their blocks, keeping their order within each, and hands its drawing over to a few stretches. One of several materials is done material by material. */
function inBlocks(mesh: THREE.Mesh): Whole[] {
  const { geometry } = mesh, position = geometry.getAttribute('position') as THREE.BufferAttribute;
  // (In a new list: the driving code keeps hold of the streets' old one, and the places of triangles in it.)
  const was = geometry.index?.array ?? Uint32Array.from({ length: position.count }, (_, i) => i), triangles = Math.floor(was.length / 3);
  const parts = Array.isArray(mesh.material) ? geometry.groups : [{ start: 0, count: triangles * 3, materialIndex: undefined }];
  const corners = position.count > 65535 ? new Uint32Array(triangles * 3) : new Uint16Array(triangles * 3);
  const wholes = parts.map(({ start, count, materialIndex }) => {
    const blocks = sortPart(was, corners, position, start / 3, Math.min(triangles, Math.floor((start + count) / 3)));
    return { blocks, materialIndex };
  });
  geometry.setIndex(new THREE.BufferAttribute(corners, 1));
  // Not drawn itself. (Its stretches are, as `visible = false` would hide them too.)
  mesh.layers.disableAll();
  return wholes.map(({ blocks, materialIndex }) => {
    const stretches = Array.from({ length: Math.min(MOST_STRETCHES, blocks.length) }, () => stretchOf(mesh, materialIndex));
    if (stretches.length) mesh.add(...stretches);
    return { blocks, stretches };
  });
}

/** Writes triangles `first` up to `last` into `corners` in order of their blocks, in the same part of the list. */
function sortPart(was: ArrayLike<number>, corners: Uint32Array | Uint16Array, position: THREE.BufferAttribute, first: number, last: number): Block[] {
  // The map waits for this and there are over a million triangles, so it works on the bare numbers.
  const at = position.array, size = position.itemSize;
  const squareOf = new Uint16Array(last - first), counts = new Uint32Array(SIDE * SIDE);
  for (let t = first; t < last; t++) {
    const a = was[t * 3] * size, b = was[t * 3 + 1] * size, c = was[t * 3 + 2] * size;
    const square = inSquare((at[a] + at[b] + at[c]) / 3) * SIDE + inSquare((at[a + 2] + at[b + 2] + at[c + 2]) / 3);
    squareOf[t - first] = square;
    counts[square]++;
  }
  const squares: number[] = [];
  counts.forEach((count, square) => { if (count) squares.push(square); });
  const place = (square: number) => curvePlace(Math.floor(square / SIDE) - SIDE / 2, (square % SIDE) - SIDE / 2);
  squares.sort((a, b) => place(a) - place(b));
  // Where each block's next triangle goes, and its lowest and highest x, y and z.
  const next = new Uint32Array(SIDE * SIDE), boundsOf: Float32Array[] = [];
  let start = first * 3;
  for (const square of squares) {
    next[square] = start;
    start += counts[square] * 3;
    boundsOf[square] = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  }
  for (let t = first; t < last; t++) {
    const square = squareOf[t - first], box = boundsOf[square];
    for (let k = 0; k < 3; k++) {
      const corner = was[t * 3 + k], x = at[corner * size], y = at[corner * size + 1], z = at[corner * size + 2];
      corners[next[square]++] = corner;
      if (x < box[0]) box[0] = x;
      if (y < box[1]) box[1] = y;
      if (z < box[2]) box[2] = z;
      if (x > box[3]) box[3] = x;
      if (y > box[4]) box[4] = y;
      if (z > box[5]) box[5] = z;
    }
  }
  return squares.map((square) => {
    const [x0, y0, z0, x1, y1, z1] = boundsOf[square], end = next[square];
    return { box: new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)), start: end - counts[square] * 3, end };
  });
}

/** Which of the curve's `SIDE` columns or rows a place (m) is in. */
const inSquare = (metres: number) => Math.min(SIDE - 1, Math.max(0, Math.floor(metres / BLOCK) + SIDE / 2));

/** A mesh that draws part of another one's numbers, always looking just like it. */
function stretchOf(whole: THREE.Mesh, materialIndex?: number): THREE.Mesh {
  const material = () => (Array.isArray(whole.material) ? whole.material[materialIndex ?? 0] : whole.material);
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(whole.geometry.attributes)) geometry.setAttribute(name, attribute);
  geometry.setIndex(whole.geometry.index);
  const mesh = new THREE.Mesh(geometry, material());
  mesh.name = `${whole.name}-stretch`;
  mesh.renderOrder = whole.renderOrder;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  Object.defineProperties(mesh, {
    material: { get: material },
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
