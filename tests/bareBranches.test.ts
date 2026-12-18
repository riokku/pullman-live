import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { bareCrown, bareShrub, bareTrunk, type LeafyKind } from '../src/bareBranches';
import { shrubHull, shrubShape } from '../src/bushes';
import { bareBranchesFor, forgetBare, isBare, setBare } from '../src/bareTrees';
import { TREE_MODELS_URL, treeShapes, type TreeModels } from '../src/treeModels';
import { standInShape, type TreeShape } from '../src/trees';

const LEAFY: LeafyKind[] = ['maple', 'poplar', 'cottonwood'];

async function loadModels(): Promise<TreeModels> {
  const bytes = readFileSync(`public/${TREE_MODELS_URL}`);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return treeShapes(gltf.scene);
}

const triangles = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
const crownBox = (shape: TreeShape) => new THREE.Box3().setFromBufferAttribute(shape.crown.getAttribute('position') as THREE.BufferAttribute);

/** The vertices drawn solid (the branches), leaving out the far haze. */
function branchPoints(g: THREE.BufferGeometry): THREE.Vector3[] {
  const p = g.getAttribute('position'), haze = g.getAttribute('bareHaze');
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i++) if (haze.getX(i) < 0.5) points.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
  return points;
}

describe('bare winter branches', () => {
  it('builds branches for every leafy kind, close up and far off, within budget', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      const near = bareCrown(kind, models.near[kind]!, 'near');
      const far = bareCrown(kind, models.far[kind]!, 'far');
      expect(triangles(near), kind).toBeGreaterThan(150);
      expect(triangles(near), kind).toBeLessThanOrEqual(450);
      // Far trees number in the tens of thousands: a few chunky limbs plus the haze outline.
      expect(triangles(far) - triangles(models.far[kind]!.crown), kind).toBeLessThanOrEqual(100);
      for (const g of [near, far]) {
        expect(g.getAttribute('color'), kind).toBeDefined();
        expect(g.getAttribute('normal'), kind).toBeDefined();
      }
    }
  });

  it('keeps the branches within the tree', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      for (const detail of ['near', 'far'] as const) {
        const shape = models[detail][kind]!;
        const box = crownBox(shape).expandByScalar(0.3);
        for (const p of branchPoints(bareCrown(kind, shape, detail))) expect(box.containsPoint(p), `${kind} ${detail}`).toBe(true);
      }
    }
  });

  it('carries the trunk on up into the branches, so every limb springs from it', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      for (const detail of ['near', 'far'] as const) {
        const plain = models.far[kind]!;
        const trunk = bareTrunk(kind, plain, detail);
        const p = trunk.getAttribute('position');
        const plainTop = new THREE.Box3().setFromBufferAttribute(plain.trunk.getAttribute('position') as THREE.BufferAttribute).max.y;
        // The plain trunk is all still there, foot and all, and the rest starts inside its top.
        const extra: THREE.Vector3[] = [];
        for (let i = plain.trunk.getAttribute('position').count; i < p.count; i++) extra.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
        const from = Math.min(...extra.map((v) => v.y)), top = Math.max(...extra.map((v) => v.y));
        expect(from, `${kind} ${detail}`).toBeLessThan(plainTop);
        // Each limb starts on the trunk's line, at a height the trunk reaches (both placed by the tree's foot).
        const shape = models[detail][kind]!;
        const limbFeet = branchPoints(bareCrown(kind, shape, detail)).filter((v) => Math.hypot(v.x, v.z) < 0.15).map((v) => v.y + shape.crownMiddle);
        expect(limbFeet.length, `${kind} ${detail}`).toBeGreaterThan(0);
        for (const y of limbFeet) {
          expect(y, `${kind} ${detail}`).toBeGreaterThan(from);
          expect(y, `${kind} ${detail}`).toBeLessThan(top);
        }
      }
    }
  });

  it('sways the branches from the tree\'s foot, as one with the trunk', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      const shape = models.near[kind]!;
      for (const g of [shape.crown, bareCrown(kind, shape, 'near'), bareCrown(kind, models.far[kind]!, 'far')]) {
        const foot = g.getAttribute('swayFoot');
        expect(foot, kind).toBeDefined();
        expect(foot.getX(0), kind).toBeCloseTo(shape.crownMiddle);
      }
      // A trunk is placed by its foot already.
      expect(bareTrunk(kind, models.far[kind]!, 'near').getAttribute('swayFoot'), kind).toBeUndefined();
    }
  });

  it('gives each kind its own shape: poplars narrow and tall, cottonwoods spreading', async () => {
    const models = await loadModels();
    const spread = (kind: LeafyKind) => {
      const points = branchPoints(bareCrown(kind, models.near[kind]!, 'near'));
      const box = new THREE.Box3().setFromPoints(points);
      return (box.max.x - box.min.x) / (box.max.y - box.min.y);
    };
    expect(spread('poplar')).toBeLessThan(spread('maple'));
    expect(spread('poplar')).toBeLessThan(spread('cottonwood'));
  });

  it('marks only the far outline as haze', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      const near = bareCrown(kind, models.near[kind]!, 'near');
      expect(Array.from(near.getAttribute('bareHaze').array).every((h) => h === 0), kind).toBe(true);
      const far = bareCrown(kind, models.far[kind]!, 'far');
      const haze = Array.from(far.getAttribute('bareHaze').array);
      const hull = models.far[kind]!.crown.getAttribute('position').count;
      expect(haze.filter((h) => h === 1).length, kind).toBe(hull);
      expect(haze.slice(0, haze.length - hull).every((h) => h === 0), kind).toBe(true);
    }
  });

  it('works on the stand-in shapes used before the models load', () => {
    for (const kind of LEAFY) {
      const shape = standInShape(kind);
      for (const detail of ['near', 'far'] as const) {
        expect(triangles(bareCrown(kind, shape, detail)), `${kind} ${detail}`).toBeGreaterThan(0);
        expect(triangles(bareTrunk(kind, shape, detail)), `${kind} ${detail}`).toBeGreaterThan(triangles(shape.trunk));
      }
    }
  });

  it('swaps a crown to its branches in winter and back in spring, and frees them when replaced', () => {
    const leafy = new THREE.BufferGeometry(), bare = new THREE.BufferGeometry();
    const mesh = new THREE.InstancedMesh(leafy, new THREE.MeshBasicMaterial(), 1);
    let freed = 0;
    leafy.addEventListener('dispose', () => freed++);
    bare.addEventListener('dispose', () => freed++);
    bareBranchesFor(mesh, bare);
    setBare(true);
    expect(isBare()).toBe(true);
    expect(mesh.geometry).toBe(bare);
    setBare(false);
    expect(mesh.geometry).toBe(leafy);

    // A mesh registered while it's already winter goes bare at once.
    setBare(true);
    const other = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 1);
    const otherBare = new THREE.BufferGeometry();
    bareBranchesFor(other, otherBare);
    expect(other.geometry).toBe(otherBare);
    setBare(false);

    forgetBare(mesh);
    forgetBare(other);
    expect(freed).toBe(2);
    setBare(true);
    expect(mesh.geometry).toBe(leafy);
    setBare(false);
  });
});

describe('bare winter bushes', () => {
  const hull = shrubHull();
  const bush = bareShrub(hull);

  it('stays cheap: there are tens of thousands of bushes', () => {
    expect(triangles(bush)).toBeGreaterThan(80);
    expect(triangles(bush)).toBeLessThanOrEqual(150);
    // The far haze is a simpler outline than the leafy bush itself.
    expect(triangles(hull)).toBeLessThan(triangles(shrubShape()));
  });

  it('springs from the ground and stays within the bush', () => {
    const points = branchPoints(bush);
    expect(Math.min(...points.map((p) => p.y))).toBeLessThan(0.02);
    for (const p of points) {
      expect(p.y).toBeGreaterThanOrEqual(-0.05);
      expect(p.length()).toBeLessThan(1.05);
    }
    // Wide as well as tall, like the leafy bush it stands in for.
    const box = new THREE.Box3().setFromPoints(points);
    expect(box.max.x - box.min.x).toBeGreaterThan(1.3);
    expect(box.max.y).toBeGreaterThan(0.85);
  });

  it('marks only the outline as haze', () => {
    const haze = Array.from(bush.getAttribute('bareHaze').array);
    const outline = hull.getAttribute('position').count;
    expect(haze.filter((h) => h === 1).length).toBe(outline);
    expect(haze.slice(0, haze.length - outline).every((h) => h === 0)).toBe(true);
  });
});
