import * as THREE from 'three';

/**
 * Draws the town's trees and bushes a block at a time (decision 0179), so the graphics card isn't
 * sent the ones behind the camera, or the ones too far off to cast a shadow in view.
 *
 * One mesh holds every plant of a kind, in block order. It stays the one the seasons colour and
 * drive mode knocks over, but isn't drawn itself: each block draws its own stretch of the same
 * numbers, and three.js skips blocks outside the view, for the picture and for the shadows.
 */

/** Size of a block (m). Smaller skips more; bigger means fewer things to draw one by one. */
export const TILE = 500;
/** How far a plant can reach from where it's placed (m): the tallest trees, swaying. */
const REACH = 45;
/** Blocks at least this far from the camera (m) draw their plants' far shape, if they have one. */
export const FAR = 300;

/** Nothing to draw: the far shape of things too small to see far off. Blocks of them are skipped altogether. */
export const NO_SHAPE = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)).setAttribute('color', new THREE.Float32BufferAttribute(9, 3));

interface Placed { x: number; z: number }

/** Which block a place is in. */
export function tileOf({ x, z }: Placed): string {
  return `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
}

/** The same things with those of each block next to each other. */
export function inTileOrder<T extends Placed>(things: readonly T[]): T[] {
  const tiles = new Map<string, T[]>();
  for (const thing of things) {
    const key = tileOf(thing), tile = tiles.get(key);
    if (tile) tile.push(thing);
    else tiles.set(key, [thing]);
  }
  return [...tiles.values()].flat();
}

interface Tiled {
  whole: THREE.InstancedMesh;
  /** `box` is where the block's plants stand. */
  tiles: { mesh: THREE.InstancedMesh; start: number; box: THREE.Box3 }[];
  far?: () => THREE.BufferGeometry;
  farFrom: number;
  /** Whether they're to be drawn at all (see `show`). */
  shown: boolean;
  placedAt: number;
  colouredAt: number;
}

export class TownTiles {
  readonly group = new THREE.Group();
  private readonly tiled: Tiled[] = [];

  constructor() {
    this.group.name = 'town-tiles';
  }

  /**
   * Draws `whole` in blocks from now on. Its plants must be in block order (`inTileOrder`), standing at `spots`.
   * `far` gives a simpler shape for blocks a long way off (asked every frame, as it can change with the seasons), at least `farFrom` metres away.
   */
  add(whole: THREE.InstancedMesh, spots: readonly Placed[], far?: () => THREE.BufferGeometry, farFrom = FAR): void {
    whole.visible = false;
    const tiles: Tiled['tiles'] = [];
    for (let start = 0, end = 0; start < spots.length; start = end) {
      const key = tileOf(spots[start]);
      while (end < spots.length && tileOf(spots[end]) === key) end++;
      const mesh = new THREE.InstancedMesh(whole.geometry, whole.material, 0);
      mesh.name = `${whole.name}-tile`;
      mesh.count = end - start;
      // A window onto the whole mesh's own numbers, not a copy.
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute((whole.instanceMatrix.array as Float32Array).subarray(start * 16, end * 16), 16);
      const box = new THREE.Box3(), at = new THREE.Vector3();
      for (let i = 0; i < mesh.count; i++) box.expandByPoint(at.fromArray(mesh.instanceMatrix.array, i * 16 + 12));
      mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      mesh.boundingSphere.radius += REACH;
      mesh.raycast = () => {}; // never picked by taps or clicks
      this.group.add(mesh);
      tiles.push({ mesh, start, box });
    }
    this.tiled.push({ whole, tiles, far, farFrom, shown: true, placedAt: -1, colouredAt: -1 });
  }

  /** Shows or hides everything drawn for these meshes (drive mode draws some of them itself). */
  show(wholes: readonly THREE.InstancedMesh[], shown: boolean): void {
    for (const tiled of this.tiled) if (wholes.includes(tiled.whole)) {
      tiled.shown = shown;
      for (const { mesh } of tiled.tiles) mesh.visible = shown && mesh.geometry !== NO_SHAPE;
    }
  }

  /** Call every frame: passes on whatever has changed on the whole meshes, and picks each block's shape for how far off it is. */
  update(camera: THREE.Vector3): void {
    for (const tiled of this.tiled) {
      const { whole, tiles, far, farFrom } = tiled, colours = whole.instanceColor;
      const moved = whole.instanceMatrix.version !== tiled.placedAt, recoloured = colours !== null && colours.version !== tiled.colouredAt;
      for (const { mesh, start, box } of tiles) {
        // The shape changes with the seasons, and when the models arrive.
        mesh.geometry = far && box.distanceToPoint(camera) >= farFrom ? far() : whole.geometry;
        mesh.visible = tiled.shown && mesh.geometry !== NO_SHAPE;
        mesh.castShadow = whole.castShadow;
        mesh.receiveShadow = whole.receiveShadow;
        mesh.customDepthMaterial = whole.customDepthMaterial;
        if (moved) mesh.instanceMatrix.needsUpdate = true;
        if (!recoloured) continue;
        mesh.instanceColor ??= new THREE.InstancedBufferAttribute((colours.array as Float32Array).subarray(start * 3, (start + mesh.count) * 3), 3);
        mesh.instanceColor.needsUpdate = true;
      }
      tiled.placedAt = whole.instanceMatrix.version;
      if (colours) tiled.colouredAt = colours.version;
    }
  }
}
