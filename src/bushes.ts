import * as THREE from 'three';
import type { GroundPainter } from './ground';
import { seededRandom } from './random';
import { snowyBushes } from './snowyBoughs';
import { paintedFinish } from './storybook';
import { bareBranchesFor, bareCrowns, isBare } from './bareTrees';
import { bareShrub } from './bareBranches';
import { BUSH_FADE, leafyBush, paintedSprays, withoutSprays } from './leafyCrowns';
import { inTileOrder } from './townTiles';
import { evenlyThinned } from './water';
import type { Season } from './seasons';

/**
 * Pullman's real bushes and hedges (decision 0023), found in the 2024 USGS
 * lidar survey by `tools/fetch-trees.mjs`: low, leafy things between half a
 * metre and three metres tall that the laser passed through the way it passes
 * through leaves (a car or a roof stops it dead). Each is drawn where the
 * survey found it, as tall and as wide as it measured, as a rounded storybook
 * clump that the seasons colour like the trees. Near the camera painted leaves
 * cover them, as they do the trees (decision 0177).
 */

/** `public/data/bushes.json`, as written by `tools/fetch-trees.mjs`. */
export interface BushData {
  source: string;
  /** Five numbers per bush: x, z, height (m), radius (m), evergreen (1) or leafy (0). */
  bushes: number[];
  /** How many of them the survey found, if others planted since follow them: those are few, and always drawn. */
  surveyed?: number;
}

/** Where one bush stands (x, z on the ground at height y), how big it is, and a random shade and turn. */
export interface BushSpot { x: number; z: number; y: number; height: number; radius: number; evergreen: boolean; shade: number; turn: number;
  /** Drawn even where the bushes are thinned out. */
  always?: boolean }

/** Leafy shrubs through the year: spring has a few in flower (lilac, spirea); in autumn the burning bushes go red among yellowing snowberry and rose. */
export const BUSH_COLOURS: Record<Season, string[]> = {
  spring: ['#8fc462', '#9fcf6c', '#82b85a', '#a9d27a', '#93c068', '#c4a6d8', '#f0e2ea'],
  summer: ['#5f8f4a', '#6e9c52', '#57844a', '#7aa45a', '#668f4c'],
  fall: ['#c9402f', '#d65a32', '#d99a3a', '#a88a3c', '#8c9a4a', '#6f9150', '#b8343a', '#c4a046'],
  // Bare twigs, grey-brown, a few with the red stems of dogwood.
  winter: ['#7a6a60', '#85746a', '#6f6259', '#8b5a4a'],
};
/** Bare bushes fade to a haze of their outline from this far off (m), fullest from this far on. */
const BUSH_HAZE = { from: 25, full: 150 };
/** Junipers, yews and arborvitae: dark green all year. */
const EVERGREEN: string[] = ['#3f6b45', '#4a7650', '#386041', '#52805a'];
export const EVERGREEN_BUSH_COLOURS: Record<Season, string[]> = { spring: EVERGREEN, summer: EVERGREEN, fall: EVERGREEN, winter: EVERGREEN };

/** The bushes in the file, standing on the ground, each with a shade and turn from the seeded generator. */
export function bushSpots(data: BushData, groundAt: (x: number, z: number) => number): BushSpot[] {
  const rand = seededRandom(4321);
  const spots: BushSpot[] = [];
  for (let i = 0; i + 4 < data.bushes.length; i += 5) {
    const [x, z, height, radius, evergreen] = data.bushes.slice(i, i + 5);
    spots.push({ x, z, y: groundAt(x, z), height, radius, evergreen: evergreen === 1, shade: rand(), turn: rand() * Math.PI * 2, always: i / 5 >= (data.surveyed ?? Infinity) });
  }
  return spots;
}

/**
 * A leafy shrub a metre tall and two across (the bushes are sized from it):
 * three rounded masses of leaves, the biggest in the middle, painted lighter
 * on top and cooler underneath.
 */
export function shrubShape(): THREE.BufferGeometry {
  const main = new THREE.IcosahedronGeometry(0.72, 0).scale(1, 0.95, 1).translate(0.05, 0.52, 0);
  const left = new THREE.IcosahedronGeometry(0.52, 0).scale(1, 0.9, 1).rotateY(0.8).translate(-0.48, 0.4, 0.22);
  const right = new THREE.IcosahedronGeometry(0.48, 0).scale(1, 0.9, 1).rotateY(2.1).translate(0.42, 0.36, -0.3);
  return fitAndPaint(merge([main, left, right]));
}

/** A leafy shrub's outline in one simple piece, for the faint haze a bare bush makes from afar. */
export function shrubHull(): THREE.BufferGeometry {
  return fitAndPaint(merge([new THREE.IcosahedronGeometry(0.8, 0)]));
}

/**
 * A leafy shrub a long way off, where it's only a few dots on the screen: a five-sided dome with no
 * underside, a little slimmer than the shrub's widest reach so it covers about as much of the view.
 */
export function farShrub(): THREE.BufferGeometry {
  const dome = new THREE.LatheGeometry([[0.72, 0], [0.9, 0.5], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 5).toNonIndexed();
  return fitAndPaint(merge([withoutFlatFaces(dome)])).scale(0.88, 1, 0.88);
}

/** Leaves out triangles with no area (a lathe makes them where it closes to a point). */
function withoutFlatFaces(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geometry.getAttribute('position'), kept: number[] = [];
  const t = new THREE.Triangle();
  for (let i = 0; i < p.count; i += 3) {
    t.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    if (t.getArea() > 1e-6) kept.push(...t.a.toArray(), ...t.b.toArray(), ...t.c.toArray());
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
}

/** An evergreen shrub, a metre tall and two across: one dense, rounded dome. */
export function evergreenShape(): THREE.BufferGeometry {
  return fitAndPaint(merge([new THREE.IcosahedronGeometry(0.8, 1).scale(1, 0.75, 1).translate(0, 0.5, 0)]));
}

/** The bushes, both kinds, with what the seasons need to recolour them (see `Seasons`). */
export interface Shrubbery {
  group: THREE.Group;
  kinds: { leafy: boolean; crowns: THREE.InstancedMesh; spots: BushSpot[]; shades: number[]; matrices: Float32Array; colours: Record<Season, string[]>;
    /** Its shape for blocks of the town a long way off, where it has a simpler one. */
    far?: () => THREE.BufferGeometry }[];
  /** The leaves over the bushes near the camera. */
  foliage: BushFoliage;
}

/** The camera moves this far (m) before the bushes near it are picked again. */
const PICK_AGAIN = 12;

/**
 * The painted leaves on the bushes near the camera (decision 0177). There are tens of thousands of
 * bushes and leaves show only close up, so the town's bushes are plain shapes, and as the camera moves the ones
 * near it are given leaves in the bush's own place, size and colour.
 */
export class BushFoliage {
  readonly group = new THREE.Group();
  private readonly kinds: { bushes: THREE.InstancedMesh; sprays: THREE.InstancedMesh; leafy: boolean }[] = [];
  private readonly pickedFrom = new THREE.Vector3(Infinity, Infinity, Infinity);
  /** Changes when the seasons recolour the bushes, or strip them bare. */
  private pickedLook = '';

  constructor() {
    this.group.name = 'bush-foliage';
  }

  cover(bushes: THREE.InstancedMesh, shape: THREE.BufferGeometry, material: THREE.Material, leafy: boolean): void {
    const sprays = new THREE.InstancedMesh(shape, material, bushes.count);
    sprays.name = `${bushes.name}-foliage`;
    sprays.count = 0;
    sprays.setColorAt(0, new THREE.Color());
    // Which bushes they're on changes as the camera moves; they're only ever near it.
    sprays.frustumCulled = false;
    sprays.raycast = () => {}; // never picked by taps or clicks
    this.group.add(sprays);
    this.kinds.push({ bushes, sprays, leafy });
  }

  /** Call every frame. */
  update(camera: THREE.Vector3): void {
    const look = `${isBare()} ${this.kinds.map((k) => k.bushes.instanceColor!.version).join()}`;
    if (look === this.pickedLook && camera.distanceTo(this.pickedFrom) < PICK_AGAIN) return;
    this.pickedLook = look;
    this.pickedFrom.copy(camera);
    const reach = (BUSH_FADE.gone + PICK_AGAIN) ** 2;
    for (const { bushes, sprays, leafy } of this.kinds) {
      const from = bushes.instanceMatrix.array, to = sprays.instanceMatrix.array;
      const colourFrom = bushes.instanceColor!.array, colourTo = sprays.instanceColor!.array;
      let n = 0;
      // Bare winter bushes have no leaves to draw.
      for (let i = 0; i < bushes.count && !(leafy && isBare()); i++) {
        const x = from[i * 16 + 12] - camera.x, y = from[i * 16 + 13] - camera.y, z = from[i * 16 + 14] - camera.z;
        if (x * x + y * y + z * z > reach) continue;
        for (let k = 0; k < 16; k++) to[n * 16 + k] = from[i * 16 + k];
        for (let k = 0; k < 3; k++) colourTo[n * 3 + k] = colourFrom[i * 3 + k];
        n++;
      }
      sprays.count = n;
      sprays.visible = n > 0;
      for (const [changed, size] of [[sprays.instanceMatrix, 16], [sprays.instanceColor!, 3]] as const) {
        changed.clearUpdateRanges();
        changed.addUpdateRange(0, n * size);
        changed.needsUpdate = true;
      }
    }
  }
}

/**
 * Draws the bushes. `max` limits how many on slower devices: they thin out evenly, not from one side of town.
 * `foliage` (0 to 1) is how thickly they're covered in leaves.
 */
export function plantBushes(spots: readonly BushSpot[], ground: GroundPainter, max: number, foliage = 1): Shrubbery {
  const kept = [...evenlyThinned(spots.filter((b) => !b.always), max), ...spots.filter((b) => b.always)];
  for (const b of kept) ground.shadowAt(b.x, b.z, b.radius * 0.9, b.height);
  const group = new THREE.Group();
  group.name = 'bushes';
  const leafyMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const evergreenMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const spraysMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const material of [leafyMaterial, evergreenMaterial, spraysMaterial]) {
    paintedFinish(material);
    paintedSprays(material, 'bush');
  }
  // (Leafy bushes are bare when it snows in winter, so the sprays with snow on are the evergreens'.)
  for (const material of [evergreenMaterial, spraysMaterial]) snowyBushes(material);
  // Leafy bushes lose their leaves in winter, as the leafy trees do: bare stems close up, and
  // a faint haze of their outline from a little way off, where the stems are too thin to see (decision 0130).
  bareCrowns(leafyMaterial, BUSH_HAZE);
  const cover = new BushFoliage();
  // There are tens of thousands, most of them far off: there each is a simple dome, or in winter only the haze (decision 0185).
  const farLeafy = leafyBush('leafy', farShrub(), 0).body, farBare = withoutSprays(farShrub());
  farBare.setAttribute('bareHaze', new THREE.BufferAttribute(new Float32Array(farBare.getAttribute('position').count).fill(1), 1));
  const farShape = () => (isBare() ? farBare : farLeafy);
  const kinds = [
    { leafy: true, shape: leafyBush('leafy', shrubShape(), foliage), material: leafyMaterial, colours: BUSH_COLOURS, bushes: inTileOrder(kept.filter((b) => !b.evergreen)) },
    { leafy: false, shape: leafyBush('evergreen', evergreenShape(), foliage), material: evergreenMaterial, colours: EVERGREEN_BUSH_COLOURS, bushes: inTileOrder(kept.filter((b) => b.evergreen)) },
  ].map(({ leafy, shape, material, colours, bushes }) => {
    const crowns = new THREE.InstancedMesh(shape.body, material, bushes.length);
    crowns.name = leafy ? 'leafy-bushes' : 'evergreen-bushes';
    if (leafy) bareBranchesFor(crowns, withoutSprays(bareShrub(shrubHull())));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), colour = new THREE.Color();
    bushes.forEach((b, i) => {
      q.setFromAxisAngle(up, b.turn);
      m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.radius, b.height, b.radius));
      crowns.setMatrixAt(i, m);
      crowns.setColorAt(i, colour.set(colours.summer[Math.floor(((b.shade * 7.31) % 1) * colours.summer.length)]));
    });
    crowns.instanceMatrix.needsUpdate = true;
    group.add(crowns);
    cover.cover(crowns, shape.sprays, spraysMaterial, leafy);
    return { leafy, crowns, spots: bushes, shades: bushes.map((b) => b.shade), matrices: new Float32Array(crowns.instanceMatrix.array), colours, far: leafy ? farShape : undefined };
  });
  return { group, kinds, foliage: cover };
}

/** Sizes a shape to stand on the ground (y = 0), a unit tall and a unit out from its middle, then paints its light. */
function fitAndPaint(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const reach = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z);
  geometry.translate(0, -box.min.y, 0).scale(1 / reach, 1 / (box.max.y - box.min.y), 1 / reach);
  // Lighter on top, level faces as they are, cool and dark underneath.
  const p = geometry.getAttribute('position');
  const colours = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const top = [1.02, 1, 0.9], side = [0.86, 0.88, 0.88], under = [0.56, 0.62, 0.74];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const facing = b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
    const [from, to, t] = facing >= 0 ? [side, top, facing] : [side, under, -facing];
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) colours[(i + k) * 3 + j] = from[j] + (to[j] - from[j]) * t;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part;
    positions.push(...(flat.getAttribute('position').array as Float32Array));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}
