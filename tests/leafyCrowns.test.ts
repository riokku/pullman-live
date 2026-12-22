import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { leafyBush, leafyCrown, paintCover, paintSprays, withoutSprays } from '../src/leafyCrowns';
import { brushShape } from '../src/water';
import { TREE_KINDS } from '../src/treeKinds';
import { TREE_MODELS_URL, treeShapes, type TreeModels } from '../src/treeModels';

const triangles = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
let models: TreeModels;

beforeAll(async () => {
  const bytes = readFileSync(`public/${TREE_MODELS_URL}`);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  models = treeShapes(gltf.scene);
});

describe('leafy crowns near the camera', () => {
  it('covers every kind within budget, with fewer leaves on phones', () => {
    for (const kind of TREE_KINDS) {
      const full = triangles(leafyCrown(kind, models.near[kind]!, 1));
      const phone = triangles(leafyCrown(kind, models.near[kind]!, 0.5));
      expect(full, kind).toBeLessThanOrEqual(520);
      expect(phone, kind).toBeLessThan(full * 0.8);
    }
  });

  it('keeps each tree about its measured size', () => {
    for (const kind of TREE_KINDS) {
      const shape = models.near[kind]!;
      const p = leafyCrown(kind, shape, 1).getAttribute('position');
      let reach = 0, top = -Infinity, low = Infinity;
      for (let i = 0; i < p.count; i++) {
        reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
        top = Math.max(top, p.getY(i));
        low = Math.min(low, p.getY(i));
      }
      // (A spray's corners are empty: its leaves stop well short of them.)
      expect(reach / shape.radius, kind).toBeGreaterThan(0.9);
      expect(reach / shape.radius, kind).toBeLessThan(1.3);
      const half = shape.height - shape.crownMiddle;
      expect(top / half, kind).toBeGreaterThan(0.85);
      expect(top / half, kind).toBeLessThan(1.3);
      expect(-low / half, kind).toBeLessThan(1.3);
    }
  });

  it('shrinks to the plain crown, at its full size, before the far shapes take over', () => {
    for (const kind of ['maple', 'poplar', 'cottonwood', 'pine'] as const) {
      const shape = models.near[kind]!;
      const g = leafyCrown(kind, shape, 1);
      const p = g.getAttribute('position'), out = g.getAttribute('sprayOut'), spray = g.getAttribute('spray');
      const plain = shape.crown.getAttribute('position');
      for (let i = 0; i < plain.count; i++) {
        expect(spray.getZ(i)).toBe(0);
        expect(p.getX(i) - out.getX(i)).toBeCloseTo(plain.getX(i), 4);
        expect(p.getY(i) - out.getY(i)).toBeCloseTo(plain.getY(i), 4);
      }
      // Each spray's corners all come together at one point.
      for (let i = plain.count; i < p.count; i += 6) {
        for (let j = 1; j < 6; j++) expect(p.getX(i + j) - out.getX(i + j)).toBeCloseTo(p.getX(i) - out.getX(i), 4);
      }
    }
  });

  it('keeps the rims of a spruce\'s middle clear of snow, so far spruces are not plain white cones', () => {
    const g = leafyCrown('spruce', models.near.spruce!, 1);
    const out = g.getAttribute('boughOut'), spray = g.getAttribute('spray');
    const middle = Array.from({ length: out.count }, (_, i) => i).filter((i) => spray.getZ(i) < 0.5);
    expect(middle.length).toBeGreaterThan(0);
    expect(middle.filter((i) => out.getX(i) === 1).length).toBe((middle.length * 2) / 3);
  });

  it('grows the same tree for every visitor', () => {
    const a = leafyCrown('maple', models.near.maple!, 1), b = leafyCrown('maple', models.near.maple!, 1);
    expect(a.getAttribute('position').array).toEqual(b.getAttribute('position').array);
    expect(paintSprays()).toEqual(paintSprays());
  });

  it('gives spruces boughs that droop: pale at the tips, dark by the trunk', () => {
    const g = leafyCrown('spruce', models.near.spruce!, 1);
    const p = g.getAttribute('position'), c = g.getAttribute('color'), spray = g.getAttribute('spray');
    let tipLight = 0, tips = 0, rootLight = 0, roots = 0, tipDrop = 0;
    for (let i = 63; i < p.count; i += 12) {
      // A bough's first corner is by the trunk; its last two rows run out to the tip.
      if (spray.getZ(i) < 0.5 || i + 11 >= p.count) continue;
      rootLight += c.getY(i); roots++;
      tipLight += c.getY(i + 11); tips++;
      tipDrop += p.getY(i) - p.getY(i + 11);
    }
    expect(tipLight / tips).toBeGreaterThan(rootLight / roots + 0.2);
    expect(tipDrop / tips).toBeGreaterThan(0.3);
  });
});

describe('sprays of willow on the bank brush', () => {
  const full = leafyBush('willow', brushShape(), 1);

  it('leave the brush itself as cheap as it was, and are fewer on phones', () => {
    expect(triangles(full.body)).toBe(60);
    expect(triangles(full.sprays)).toBeLessThanOrEqual(110);
    expect(triangles(leafyBush('willow', brushShape(), 0.5).sprays)).toBeLessThan(triangles(full.sprays) * 0.6);
  });

  it('stand up from it, pale at the tips, and shrink back into it', () => {
    const p = full.sprays.getAttribute('position'), out = full.sprays.getAttribute('sprayOut'), c = full.sprays.getAttribute('color');
    for (let i = 0; i < p.count; i += 6) {
      // The first corner is at the foot, the last at the tip above it.
      const tall = Math.hypot(p.getX(i + 5) - p.getX(i), p.getY(i + 5) - p.getY(i), p.getZ(i + 5) - p.getZ(i));
      expect((p.getY(i + 5) - p.getY(i)) / tall).toBeGreaterThan(0.6);
      expect(c.getY(i + 5)).toBeGreaterThan(c.getY(i));
      const root = new THREE.Vector3(p.getX(i) - out.getX(i), p.getY(i) - out.getY(i), p.getZ(i) - out.getZ(i));
      for (let j = 1; j < 6; j++) expect(p.getY(i + j) - out.getY(i + j)).toBeCloseTo(root.y, 4);
      expect(root.length()).toBeLessThan(0.85);
    }
  });
});

describe('the painted leaves', () => {
  it('leaves every spray an empty border, so its square edge never shows', () => {
    const data = paintSprays(), width = 512;
    for (let i = 0; i < width; i++) {
      expect(data[i * 2 + 1]).toBeLessThan(128);
      expect(data[(127 * width + i) * 2 + 1]).toBeLessThan(128);
    }
  });

  it('covers the crown beneath in both light leaves and deep shade', () => {
    const cover = Array.from(paintCover());
    expect(cover.filter((v) => v > 170).length).toBeGreaterThan(1000);
    expect(cover.filter((v) => v < 110).length).toBeGreaterThan(300);
  });

  it('leaves bare branches as they are', () => {
    const branches = withoutSprays(new THREE.BoxGeometry());
    expect(Array.from(branches.getAttribute('spray').array).every((v) => v === -1)).toBe(true);
    expect(Array.from(branches.getAttribute('sprayOut').array).every((v) => v === 0)).toBe(true);
  });
});
