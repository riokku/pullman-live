import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { bareCrown, bareShrub, bareTrunk, WINTER_TINTS, type LeafyKind } from '../src/bareBranches';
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

const plainTop = (shape: TreeShape) => new THREE.Box3().setFromBufferAttribute(shape.trunk.getAttribute('position') as THREE.BufferAttribute).max.y;

/** A trunk's middle, how far its corners reach from it, and its colour, at its top above `from`. */
function columnAt(trunk: THREE.BufferGeometry, from: number): { x: number; z: number; radius: number; colour: THREE.Color } {
  const p = trunk.getAttribute('position'), c = trunk.getAttribute('color');
  const top: number[] = [];
  for (let i = 0; i < p.count; i++) if (p.getY(i) > from) top.push(i);
  let x = 0, z = 0, radius = 0;
  const colour = new THREE.Color(0, 0, 0);
  for (const i of top) { x += p.getX(i) / top.length; z += p.getZ(i) / top.length; }
  for (const i of top) {
    radius = Math.max(radius, Math.hypot(p.getX(i) - x, p.getZ(i) - z));
    if (c) colour.add(new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)).multiplyScalar(1 / top.length));
  }
  return { x, z, radius, colour };
}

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
        // Below the crown, only the trunk carrying on up from inside the plain trunk's top.
        box.min.y = plainTop(models.far[kind]!) - shape.crownMiddle - 1.3;
        for (const p of branchPoints(bareCrown(kind, shape, detail, models.far[kind]!.trunk))) expect(box.containsPoint(p), `${kind} ${detail}`).toBe(true);
      }
    }
  });

  it('carries the trunk on up into the branches as one piece, from inside the plain trunk', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      for (const detail of ['near', 'far'] as const) {
        const plain = models.far[kind]!;
        const shape = models[detail][kind]!;
        const points = branchPoints(bareCrown(kind, shape, detail, plain.trunk)).map((v) => v.setY(v.y + shape.crownMiddle));
        const top = plainTop(plain);
        // It starts inside the trunk's top, and down there it is no wider than the trunk.
        const low = points.filter((v) => v.y < top);
        expect(low.length, `${kind} ${detail}`).toBeGreaterThan(0);
        const column = columnAt(plain.trunk, top - 0.4);
        for (const v of low) expect(Math.hypot(v.x - column.x, v.z - column.z), `${kind} ${detail}`).toBeLessThan(column.radius * 1.12);
        // The plain trunk is left as it is: the bare crown does the carrying on.
        expect(triangles(bareTrunk(plain)), kind).toBe(triangles(plain.trunk));
      }
    }
  });

  it('keeps every limb thinner than the trunk it springs from, and sizes them as the trunk is', async () => {
    const models = await loadModels();
    for (const kind of LEAFY) {
      for (const detail of ['near', 'far'] as const) {
        const shape = models[detail][kind]!;
        const g = bareCrown(kind, shape, detail, models.far[kind]!.trunk);
        const girth = g.getAttribute('bareGirth'), p = g.getAttribute('position');
        const box = crownBox(shape);
        let trunk = 0, limbs = 0;
        for (let i = 0; i < girth.count; i++) {
          const out = Math.hypot(girth.getX(i), girth.getZ(i));
          expect(girth.getY(i)).toBe(0);
          // The trunk's corners are marked from the tree's own middle line; a limb's from its own.
          const onTrunkLine = Math.abs(girth.getX(i) - p.getX(i)) < 1e-6 && Math.abs(girth.getZ(i) - p.getZ(i)) < 1e-6;
          if (onTrunkLine) trunk = Math.max(trunk, out);
          else if (p.getY(i) > box.min.y) limbs = Math.max(limbs, out);
        }
        expect(limbs, `${kind} ${detail}`).toBeGreaterThan(0);
        expect(limbs, `${kind} ${detail}`).toBeLessThan(trunk * 0.8);
      }
    }
    // Bushes are sized as built.
    expect(bareShrub(shrubHull()).getAttribute('bareGirth')).toBeUndefined();
  });

  it('colours the branches as the trunk, once the winter tints are on', async () => {
    const models = await loadModels();
    const tint = new THREE.Color(0, 0, 0);
    for (const t of WINTER_TINTS) tint.add(new THREE.Color(t).multiplyScalar(1 / WINTER_TINTS.length));
    for (const kind of LEAFY) {
      const plain = models.far[kind]!.trunk;
      const g = bareCrown(kind, models.near[kind]!, 'near', plain);
      // The first part built is the trunk carried on up.
      const c = g.getAttribute('color');
      const shown = new THREE.Color(c.getX(0) * tint.r, c.getY(0) * tint.g, c.getZ(0) * tint.b);
      const bark = columnAt(plain, plainTop(models.far[kind]!) - 0.2).colour;
      expect(shown.r, kind).toBeCloseTo(bark.r, 2);
      expect(shown.g, kind).toBeCloseTo(bark.g, 2);
      expect(shown.b, kind).toBeCloseTo(bark.b, 2);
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
      expect(bareTrunk(models.far[kind]!).getAttribute('swayFoot'), kind).toBeUndefined();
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
        expect(branchPoints(bareCrown(kind, shape, detail)).some((v) => v.y + shape.crownMiddle < plainTop(shape)), `${kind} ${detail}`).toBe(true);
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
