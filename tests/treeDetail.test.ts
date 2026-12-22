import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { setBare } from '../src/bareTrees';
import { NEAR_TREES, pickNear, TreeDetail } from '../src/treeDetail';
import { TREE_KINDS } from '../src/treeKinds';
import { fitShape, TREE_MODELS_URL, treeShape, treeShapes, type TreeModels } from '../src/treeModels';
import { standInShape, type TreeCrowns, type TreeShape } from '../src/trees';

async function loadModels(): Promise<TreeModels> {
  const bytes = readFileSync(`public/${TREE_MODELS_URL}`);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return treeShapes(gltf.scene);
}
const triangles = (shape: TreeShape) => (shape.crown.getAttribute('position').count + shape.trunk.getAttribute('position').count) / 3;

describe('storybook tree models', () => {
  it('has a full shape and a simpler far shape for every kind', async () => {
    const models = await loadModels();
    for (const kind of TREE_KINDS) {
      const near = models.near[kind]!, far = models.far[kind]!;
      expect(near, kind).toBeDefined();
      expect(far, kind).toBeDefined();
      expect(triangles(near), kind).toBeLessThanOrEqual(240);
      expect(triangles(far), kind).toBeLessThanOrEqual(100);
      // The far shape is stretched to the same size, so trees don't jump when they swap.
      expect(far.height).toBe(near.height);
      expect(far.radius).toBe(near.radius);
    }
  });

  it('gives leafy trees a crown over most of their height, not a tuft on a pole', async () => {
    const { near } = await loadModels();
    for (const kind of ['maple', 'poplar'] as const) {
      const box = new THREE.Box3().setFromBufferAttribute(near[kind]!.crown.getAttribute('position') as THREE.BufferAttribute);
      const crownDepth = box.max.y - box.min.y;
      expect(crownDepth / near[kind]!.height, kind).toBeGreaterThan(0.6);
    }
  });

  it('flares each trunk at its foot', async () => {
    const { near } = await loadModels();
    for (const kind of TREE_KINDS) {
      const p = near[kind]!.trunk.getAttribute('position');
      let foot = 0, chest = 0;
      for (let i = 0; i < p.count; i++) {
        const reach = Math.hypot(p.getX(i), p.getZ(i));
        if (p.getY(i) < 0) foot = Math.max(foot, reach);
        else if (p.getY(i) > 0.3 && p.getY(i) < 1.5) chest = Math.max(chest, reach);
      }
      expect(foot, kind).toBeGreaterThan(chest * 1.2);
    }
  });

  it('paints the crowns lighter on top than underneath, with cooler shade', async () => {
    const { near } = await loadModels();
    const crown = near.maple!.crown;
    const p = crown.getAttribute('position'), c = crown.getAttribute('color');
    let top = 0, topN = 0, under = 0, underN = 0, underBlue = 0;
    const box = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute);
    for (let i = 0; i < p.count; i++) {
      const grey = 0.299 * c.getX(i) + 0.587 * c.getY(i) + 0.114 * c.getZ(i);
      if (p.getY(i) > box.max.y - 1) { top += grey; topN++; }
      if (p.getY(i) < box.min.y + 1) { under += grey; underN++; underBlue += c.getZ(i) - c.getX(i); }
    }
    expect(top / topN).toBeGreaterThan(under / underN + 0.1);
    expect(underBlue / underN).toBeGreaterThan(0); // cool, not just darker
  });
});

describe('a painted tree from Blender', () => {
  it('keeps the light painted into its colours, warm hints and all', () => {
    const tree = new THREE.Group();
    const leaves = new THREE.BoxGeometry(6, 4, 6).translate(0, 8, 0).toNonIndexed();
    const count = leaves.getAttribute('position').count;
    const paint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) paint.set(leaves.getAttribute('position').getY(i) > 8 ? [1, 0.97, 0.86] : [0.55, 0.6, 0.7], i * 3);
    leaves.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    tree.add(new THREE.Mesh(leaves, new THREE.MeshStandardMaterial({ name: 'maple_leaf', color: '#ffffff' })));
    tree.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4).translate(0, 3, 0), new THREE.MeshStandardMaterial({ name: 'maple_bark', color: '#6b4e3a' })));
    tree.updateMatrixWorld(true);
    const colours = treeShape(tree).crown.getAttribute('color');
    const shades = Array.from({ length: colours.count }, (_, i) => [colours.getX(i), colours.getY(i), colours.getZ(i)]);
    expect(shades.some(([r, , b]) => r > b)).toBe(true); // warm tops
    expect(shades.some(([r, , b]) => b > r)).toBe(true); // cool undersides
  });

  it('stretches a far shape to the near one', () => {
    const shape = (crownLow: number, crownHigh: number, reach: number): TreeShape => {
      const crown = new THREE.BoxGeometry(reach * 2, crownHigh - crownLow, reach * 2).translate(0, (crownHigh + crownLow) / 2, 0);
      const box = crown.clone();
      box.computeBoundingBox();
      const middle = (crownLow + crownHigh) / 2;
      return { crown: crown.translate(0, -middle, 0), trunk: new THREE.BoxGeometry(0.4, crownLow, 0.4).translate(0, crownLow / 2, 0), height: crownHigh, radius: reach, crownMiddle: middle };
    };
    const near = shape(3, 11, 4.5), far = shape(4, 10, 4);
    const fitted = fitShape(far, near);
    const box = new THREE.Box3().setFromBufferAttribute(fitted.crown.getAttribute('position') as THREE.BufferAttribute);
    expect(box.min.y).toBeCloseTo(-4);
    expect(box.max.y).toBeCloseTo(4);
    expect(box.max.x).toBeCloseTo(4.5);
    expect(fitted.crownMiddle).toBe(near.crownMiddle);
  });
});

describe('trees near the camera', () => {
  it('picks the trees whose crowns are within reach', () => {
    const crowns = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
    const m = new THREE.Matrix4();
    crowns.setMatrixAt(0, m.makeTranslation(100, 8, 0));
    crowns.setMatrixAt(1, m.makeTranslation(NEAR_TREES + 50, 8, 0));
    crowns.setMatrixAt(2, m.makeTranslation(0, 8, -300));
    expect(pickNear(crowns, new THREE.Vector3(0, 100, 0), NEAR_TREES)).toEqual([0, 2]);
  });

  it('leaves the far leafy crowns out of the shadows while the trees are bare, and only then', () => {
    const shape = standInShape('maple'), material = new THREE.MeshBasicMaterial();
    const trees: TreeCrowns = {
      kind: 'maple', leafy: true, shades: [0], matrices: new Float32Array(16),
      crowns: new THREE.InstancedMesh(shape.crown, material, 1), trunks: new THREE.InstancedMesh(shape.trunk, material, 1),
      spots: [{ x: 0, z: 0, y: 0, height: 12, radius: 4, conifer: false, shade: 0 }],
    };
    const detail = new TreeDetail([trees], { maple: standInShape('maple') }, {}, true, 1);
    const near = detail.group.getObjectByName('maple-crowns-near')!;
    for (const bare of [false, true, false]) {
      setBare(bare);
      detail.update(new THREE.PerspectiveCamera());
      expect(trees.crowns.castShadow).toBe(!bare);
      expect(near.castShadow).toBe(bare);
    }
  });
});
