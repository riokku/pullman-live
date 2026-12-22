import * as THREE from 'three';
import { patchShader } from './shaderPatch';
import { swayTrees } from './treeSway';
import { markBoughs, snowyBoughs } from './snowyBoughs';
import { bareBranchesFor, bareCrowns, isBare } from './bareTrees';
import { bareCrown, bareTrunk, type LeafyKind } from './bareBranches';
import { leafyCrown, paintedSprays, withoutSprays } from './leafyCrowns';
import { paintedFinish } from './storybook';
import type { TreeKind } from './treeKinds';
import type { TreeCrowns, TreeShape } from './trees';

/**
 * Trees closer to the camera than this (m) are drawn with their full storybook
 * shapes; further off, with the simpler far shapes (decision 0014).
 */
export const NEAR_TREES = 650;
/** Trees are picked for the near meshes this much further out, so a tree is never in neither... */
const PICK_MARGIN = 150;
/** ...and picked again whenever the camera has moved this far since the last pick (m). */
const PICK_AGAIN = 60;
/** Bare branches just out of view are still drawn this far from its edges (m), as the low winter sun throws their shadows into it. */
const BARE_SHADOW = 250;

/**
 * How far out the far shapes stop being hidden. 0 (the far shapes everywhere)
 * until the near shapes are ready.
 */
const NEAR_UNIFORM = { value: 0 };

/**
 * Hides each tree drawn with `material` on one side of `NEAR_UNIFORM`: the far
 * shapes hide the trees inside it, the near shapes those outside. A hidden tree
 * shrinks to a point, so nothing of it is drawn.
 */
export function drawTreesOnly(material: THREE.Material, side: 'near' | 'far'): void {
  patchShader(material, `trees-${side}`, (shader) => {
    shader.uniforms.uNearTrees = NEAR_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uNearTrees;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 treeAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  bool near = distance(treeAt, cameraPosition) < uNearTrees;
  if (${side === 'far' ? 'near' : '!near'}) transformed = vec3(0.0);
}
#endif`);
  });
}

/** The near shapes of one kind: copies of the trees near the camera, kept in step with the whole set. */
interface NearKind {
  trees: TreeCrowns;
  crowns: THREE.InstancedMesh;
  trunks: THREE.InstancedMesh;
  picked: number[];
}

/**
 * Draws the trees near the camera with their full shapes. The forest's own
 * meshes keep every tree (with the far shapes), and stay the ones the seasons
 * colour and drive mode knocks over: each frame the near trees copy where they
 * stand, how they lean and what colour they are from them.
 */
export class TreeDetail {
  readonly group = new THREE.Group();
  private readonly kinds: NearKind[] = [];
  private readonly view = new THREE.Frustum();
  private readonly pickedFrom = new THREE.Vector3(Infinity, Infinity, Infinity);

  /**
   * @param shapes each kind's full shape
   * @param simple each kind's simpler far shape: its plain trunk carries the bare branches in winter
   * @param foliage how thickly the crowns are covered in leaves and needles (0 to 1)
   */
  constructor(forest: readonly TreeCrowns[], shapes: Partial<Record<TreeKind, TreeShape>>, simple: Partial<Record<TreeKind, TreeShape>>, private readonly castShadow: boolean, foliage: number) {
    this.group.name = 'trees-near';
    // The crowns' own normals shade them round, under their painted leaves and needles.
    const crownMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    const leafyCrownMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    const trunkMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    for (const material of [crownMaterial, leafyCrownMaterial, trunkMaterial]) {
      paintedFinish(material);
      drawTreesOnly(material, 'near');
      swayTrees(material);
    }
    for (const material of [crownMaterial, leafyCrownMaterial]) paintedSprays(material);
    bareCrowns(leafyCrownMaterial);
    snowyBoughs(crownMaterial);
    for (const trees of forest) {
      const shape = shapes[trees.kind];
      if (!shape || !trees.spots.length) continue;
      const crown = leafyCrown(trees.kind, shape, foliage);
      const crowns = trees.leafy
        ? new THREE.InstancedMesh(crown, leafyCrownMaterial, trees.spots.length)
        : new THREE.InstancedMesh(markBoughs(crown), crownMaterial, trees.spots.length);
      const trunks = new THREE.InstancedMesh(shape.trunk, trunkMaterial, trees.spots.length);
      // Bare branches close up cast their shadows, as real bare trees do. In winter the tree is
      // its plain trunk (the full one's limbs end where its leaves were), carried on up into
      // the branches by the bare crown.
      if (trees.leafy) {
        const plain = simple[trees.kind] ?? shape;
        bareBranchesFor(crowns, withoutSprays(bareCrown(trees.kind as LeafyKind, shape, 'near', plain.trunk)));
        bareBranchesFor(trunks, bareTrunk(plain));
      }
      crowns.name = `${trees.kind}-crowns-near`;
      trunks.name = `${trees.kind}-trunks-near`;
      crowns.setColorAt(0, new THREE.Color());
      for (const mesh of [crowns, trunks]) {
        mesh.count = 0;
        // Where they are changes as the camera moves; they're only ever near it.
        mesh.frustumCulled = false;
        mesh.castShadow = castShadow;
        this.group.add(mesh);
      }
      this.kinds.push({ trees, crowns, trunks, picked: [] });
    }
    NEAR_UNIFORM.value = NEAR_TREES;
  }

  /** Picks the trees near the camera (when it has moved far enough) and copies those in view from the forest. */
  update(camera: THREE.Camera): void {
    if (camera.position.distanceTo(this.pickedFrom) > PICK_AGAIN) {
      this.pickedFrom.copy(camera.position);
      for (const kind of this.kinds) kind.picked = pickNear(kind.trees.crowns, camera.position, NEAR_TREES + PICK_MARGIN);
    }
    camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const beyond = this.castShadow && isBare() ? BARE_SHADOW : 2;
    for (const kind of this.kinds) {
      copyPicked(kind, inView(kind.trees, kind.picked, this.view, beyond));
      // Every tree's far shape casts its shadow, near or not (`trees.ts`), so a leafy crown needn't cast
      // a second one. Only bare branches cast their own: far bare crowns have no shadow.
      kind.crowns.castShadow = this.castShadow && kind.trees.leafy && isBare();
      // (Those are left out of the shadows altogether, rather than sent to the graphics card to be thrown away.)
      if (kind.trees.leafy) kind.trees.crowns.castShadow = this.castShadow && !isBare();
    }
  }
}

/** The trees whose crowns are within `reach` of `from`. */
export function pickNear(crowns: THREE.InstancedMesh, from: THREE.Vector3, reach: number): number[] {
  const m = crowns.instanceMatrix.array;
  const picked: number[] = [];
  const most = reach * reach;
  for (let i = 0; i < crowns.count; i++) {
    const dx = m[i * 16 + 12] - from.x, dy = m[i * 16 + 13] - from.y, dz = m[i * 16 + 14] - from.z;
    if (dx * dx + dy * dy + dz * dz < most) picked.push(i);
  }
  return picked;
}

/** Those of the picked trees that are in view, or within `beyond` metres of it. */
export function inView({ crowns, spots }: Pick<TreeCrowns, 'crowns' | 'spots'>, picked: readonly number[], view: THREE.Frustum, beyond: number): number[] {
  const m = crowns.instanceMatrix.array, ball = new THREE.Sphere();
  return picked.filter((i) => {
    ball.center.fromArray(m, i * 16 + 12);
    // Round the crown's middle, wide enough for the whole tree, foot and all.
    ball.radius = Math.max(spots[i].height, spots[i].radius) + beyond;
    return view.intersectsSphere(ball);
  });
}

function copyPicked({ trees, crowns, trunks }: NearKind, picked: readonly number[]): void {
  copyRows(trees.crowns.instanceMatrix, crowns.instanceMatrix, picked, 16);
  copyRows(trees.trunks.instanceMatrix, trunks.instanceMatrix, picked, 16);
  if (trees.crowns.instanceColor && crowns.instanceColor) copyRows(trees.crowns.instanceColor, crowns.instanceColor, picked, 3);
  crowns.count = trunks.count = picked.length;
  // (Sending the graphics card none of a list would send it the whole list.)
  crowns.visible = trunks.visible = picked.length > 0;
}

/** Copies the picked rows of `from` to the start of `to`, and sends only those to the graphics card. */
function copyRows(from: THREE.BufferAttribute, to: THREE.BufferAttribute, picked: readonly number[], size: number): void {
  const a = from.array, b = to.array;
  picked.forEach((i, j) => {
    for (let k = 0; k < size; k++) b[j * size + k] = a[i * size + k];
  });
  to.clearUpdateRanges();
  to.addUpdateRange(0, picked.length * size);
  to.needsUpdate = true;
}
