import * as THREE from 'three';
import type { GroundPainter } from './ground';
import { seededRandom } from './random';
import { LEAFY, TREE_KINDS, type TreeKind } from './treeKinds';
import { bareCrown, type LeafyKind } from './bareBranches';
import { paintedFinish } from './storybook';
import { drawTreesOnly, TreeDetail } from './treeDetail';
import { inTileOrder } from './townTiles';
import { swayFrom, swayTrees } from './treeSway';
import { markBoughs, snowyBoughs } from './snowyBoughs';
import { bareBranchesFor, bareCrowns, bareShadows, forgetBare } from './bareTrees';
import type { TreeModels } from './treeModels';

/** Where one tree stands (x, z on the ground at height y) and how big it is. */
export interface TreeSpot {
  x: number; z: number; y: number; height: number; radius: number; conifer: boolean; shade: number;
  /** The photos show it to be a spruce. */
  spruce?: true;
}

/**
 * Pullman's real trees, found in the 2024 USGS lidar survey by
 * `tools/fetch-trees.mjs`: each stands where the laser found its top, as tall
 * and as wide as it measured, drawn as one of five kinds (`treeKinds.ts`).
 */
export interface Forest {
  group: THREE.Group;
  kinds: TreeCrowns[];
  /** The full storybook shapes near the camera, once the models are in (call its `update` every frame). */
  detail?: TreeDetail;
}

/**
 * One kind of tree: its crowns, with what's needed to recolour and resize
 * them for the seasons, and its trunks and spots (in the same order), so
 * drive mode can knock trees over.
 */
export interface TreeCrowns {
  kind: TreeKind;
  leafy: boolean;
  crowns: THREE.InstancedMesh;
  shades: number[];
  matrices: Float32Array;
  trunks: THREE.InstancedMesh;
  spots: TreeSpot[];
}

/**
 * How one kind of tree is drawn, at the size it was modelled: its crown, with
 * its middle at height 0 and the trunk's line at x = z = 0, and its trunk
 * (with any limbs) standing at the origin. `height` is the whole tree's and
 * `radius` the crown's widest reach.
 */
export interface TreeShape {
  crown: THREE.BufferGeometry;
  trunk: THREE.BufferGeometry;
  height: number;
  radius: number;
  crownMiddle: number;
}

/** `public/data/trees.json`, as written by `tools/fetch-trees.mjs`. */
export interface TreeData {
  source: string;
  /** Five numbers per tree: x, z, height (m), crown radius (m), evergreen (1) or leafy (0). A site's fixes mark the spruces its photos show with a 2. */
  trees: number[];
}

/**
 * The trees in the file, standing on the ground. Each gets a shade from the
 * seeded generator, so every visitor sees the same colours.
 */
export function treeSpots(data: TreeData, groundAt: (x: number, z: number) => number): TreeSpot[] {
  const rand = seededRandom(1234);
  const spots: TreeSpot[] = [];
  for (let i = 0; i + 4 < data.trees.length; i += 5) {
    const [x, z, height, radius, evergreen] = data.trees.slice(i, i + 5);
    spots.push({ x, z, y: groundAt(x, z), height, radius, conifer: evergreen > 0, ...(evergreen === 2 && { spruce: true as const }), shade: rand() });
  }
  return spots;
}

/**
 * @param always trees to keep whatever the device, such as the street trees placed by hand
 * (they'd otherwise be among the first left out, being young and small)
 */
export function plantTrees(spots: TreeSpot[], kindOf: (tree: TreeSpot) => TreeKind, ground: GroundPainter, maxTrees: number, always: ReadonlySet<TreeSpot> = new Set()): Forest {
  const kept = keptTrees(spots, maxTrees, always);
  for (const t of kept) ground.shadowAt(t.x, t.z, t.radius * 0.9, t.height);

  const group = new THREE.Group();
  group.name = 'trees';
  const crownMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const leafyCrownMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const trunkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (const material of [crownMaterial, leafyCrownMaterial, trunkMaterial]) {
    paintedFinish(material);
    // Once the models are in, these draw only the trees far from the camera (`treeDetail.ts`).
    drawTreesOnly(material, 'far');
    swayTrees(material);
  }
  bareCrowns(leafyCrownMaterial);
  snowyBoughs(crownMaterial);
  const kinds = TREE_KINDS.map((kind) => {
    const trees = inTileOrder(kept.filter((t) => kindOf(t) === kind));
    const shape = standInShape(kind);
    const crowns = LEAFY[kind]
      ? new THREE.InstancedMesh(shape.crown, leafyCrownMaterial, trees.length)
      : new THREE.InstancedMesh(markBoughs(shape.crown), crownMaterial, trees.length);
    const trunks = new THREE.InstancedMesh(shape.trunk, trunkMaterial, trees.length);
    if (LEAFY[kind]) {
      bareShadows(crowns);
      // The far trunks are plain already: the bare crown carries them on up into its branches.
      bareBranchesFor(crowns, bareCrown(kind as LeafyKind, shape, 'far'));
    }
    crowns.name = `${kind}-crowns`;
    trunks.name = `${kind}-trunks`;
    group.add(crowns, trunks);
    const forKind: TreeCrowns = {
      kind, leafy: LEAFY[kind], crowns, trunks, spots: trees,
      shades: trees.map((t) => t.shade), matrices: new Float32Array(trees.length * 16),
    };
    placeTrees(forKind, shape);
    return forKind;
  });
  return { group, kinds };
}

/** If there are too many for this device, leave out the smallest first, but never one of `always`. */
export function keptTrees(spots: TreeSpot[], maxTrees: number, always: ReadonlySet<TreeSpot>): TreeSpot[] {
  if (spots.length <= maxTrees) return spots;
  const rest = spots.filter((t) => !always.has(t)).sort((a, b) => b.height - a.height);
  return [...rest.slice(0, Math.max(0, maxTrees - always.size)), ...spots.filter((t) => always.has(t))];
}

/**
 * Draws each kind of tree with its shapes from `treeModels.ts` in place of the
 * stand-in: the far shape for every tree, and the full one near the camera.
 * Where the trees stand, and how drive mode treats them, stay the same. Apply
 * the seasons again afterwards: this resets the crowns.
 * @param foliage how thickly the near crowns are covered in leaves and needles (0 to 1)
 */
export function reshapeTrees(forest: Forest, models: TreeModels, foliage = 1): void {
  for (const trees of forest.kinds) {
    const shape = models.near[trees.kind];
    if (!shape) continue;
    // (A far shape is the near one's size, so both are placed the same way.)
    const drawn = models.far[trees.kind] ?? shape;
    if (trees.leafy) forgetBare(trees.crowns);
    else trees.crowns.geometry.dispose();
    trees.trunks.geometry.dispose();
    trees.crowns.geometry = trees.leafy ? drawn.crown : markBoughs(drawn.crown);
    trees.trunks.geometry = drawn.trunk;
    if (trees.leafy) {
      bareBranchesFor(trees.crowns, bareCrown(trees.kind as LeafyKind, drawn, 'far'));
    }
    placeTrees(trees, shape);
  }
  const withFar = forest.kinds.filter((trees) => models.far[trees.kind]);
  if (!withFar.length) return;
  const near = Object.fromEntries(withFar.map((trees) => [trees.kind, models.near[trees.kind]]));
  const far = Object.fromEntries(withFar.map((trees) => [trees.kind, models.far[trees.kind]]));
  forest.detail = new TreeDetail(withFar, near, far, forest.kinds.some((trees) => trees.crowns.castShadow), foliage);
  forest.group.add(forest.detail.group);
}

/** Sizes each tree's crown and trunk to what the lidar measured. */
function placeTrees(trees: TreeCrowns, shape: TreeShape): void {
  const { crowns, trunks } = trees;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), green = new THREE.Color('#79a95b');
  trees.spots.forEach((t, i) => {
    // As tall as measured, the crown as wide as measured, the trunk as stout as the tree is tall.
    const tall = t.height / shape.height;
    const wide = t.radius / shape.radius;
    const stout = Math.max(0.5, tall);
    q.setFromAxisAngle(up, t.shade * Math.PI * 2);
    crowns.setMatrixAt(i, m.compose(p.set(t.x, t.y + shape.crownMiddle * tall, t.z), q, s.set(wide, tall, wide)));
    crowns.setColorAt(i, green);
    // A little into the ground, so it stands on slopes.
    trunks.setMatrixAt(i, m.compose(p.set(t.x, t.y - 0.3, t.z), q, s.set(stout, tall, stout)));
  });
  for (const mesh of [crowns, trunks]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  trees.matrices.set(crowns.instanceMatrix.array);
}

/** The simple shapes drawn until the models arrive (or if they can't load). */
export function standInShape(kind: TreeKind): TreeShape {
  const conifer = !LEAFY[kind];
  const height = 12, radius = conifer ? 3 : 4;
  const depth = conifer ? 10.5 : 6.5;
  const shape = conifer ? new THREE.ConeGeometry(radius, depth, 7) : new THREE.IcosahedronGeometry(1, 0).scale(radius, depth / 2, radius);
  // (The icosahedron comes without an index already; asking again only logs a warning.)
  const crown = shape.index ? shape.toNonIndexed() : shape;
  const stem = height - depth + 1;
  const trunk = new THREE.CylinderGeometry(0.12, 0.18, stem, 5).translate(0, stem / 2, 0).toNonIndexed();
  paint(crown, '#ffffff');
  paint(trunk, '#7a5a43');
  return { crown: swayFrom(crown, height - depth / 2), trunk, height, radius, crownMiddle: height - depth / 2 };
}

function paint(geometry: THREE.BufferGeometry, colour: string): void {
  const c = new THREE.Color(colour);
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colours, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
