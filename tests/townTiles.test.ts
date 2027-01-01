import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FAR, inTileOrder, NO_SHAPE, TILE, TownTiles } from '../src/townTiles';
import { inView } from '../src/treeDetail';
import type { TreeSpot } from '../src/trees';

/** Plants back and forth across four blocks, so neighbours in the list are far apart on the map. */
const scattered = Array.from({ length: 40 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (100 + i), z: (i % 4 < 2 ? 1 : -1) * (100 + i), id: i }));

const HERE = new THREE.Vector3();

function planted(spots: readonly { x: number; z: number }[], far?: () => THREE.BufferGeometry) {
  const whole: THREE.InstancedMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), spots.length);
  spots.forEach((s, i) => {
    whole.setMatrixAt(i, new THREE.Matrix4().makeTranslation(s.x, 5, s.z));
    whole.setColorAt(i, new THREE.Color(i / 100, 0, 0));
  });
  const tiles = new TownTiles();
  tiles.add(whole, spots, far);
  tiles.update(HERE);
  return { whole, tiles, blocks: tiles.group.children as THREE.InstancedMesh[] };
}

describe('the town in blocks', () => {
  it('puts each block together, losing nothing', () => {
    const ordered = inTileOrder(scattered);
    expect(ordered.map((s) => s.id).sort((a, b) => a - b)).toEqual(scattered.map((s) => s.id));
    const blocks = ordered.map((s) => `${Math.floor(s.x / TILE)},${Math.floor(s.z / TILE)}`);
    expect(blocks.filter((b, i) => b !== blocks[i - 1]).length).toBe(new Set(blocks).size);
  });

  it('draws every plant once, where it stands and in its colour, and not the whole mesh as well', () => {
    const spots = inTileOrder(scattered);
    const { whole, blocks } = planted(spots);
    expect(whole.visible).toBe(false);
    expect(blocks.length).toBe(4);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    const drawn = blocks.flatMap((b) => Array.from({ length: b.count }, (_, i) => {
      b.getMatrixAt(i, m);
      b.getColorAt(i, c);
      return [m.elements[12], m.elements[14], Math.round(c.r * 100)];
    }));
    expect(drawn).toEqual(spots.map((s, i) => [s.x, s.z, i]));
  });

  it('keeps every plant inside its block\'s bounds, with room for its height', () => {
    const { blocks } = planted(inTileOrder(scattered));
    const m = new THREE.Matrix4(), at = new THREE.Vector3();
    for (const block of blocks) for (let i = 0; i < block.count; i++) {
      block.getMatrixAt(i, m);
      expect(at.setFromMatrixPosition(m).distanceTo(block.boundingSphere!.center)).toBeLessThan(block.boundingSphere!.radius - 40);
    }
  });

  it('skips blocks with nothing to show that far off, and keeps hidden ones hidden', () => {
    const { whole, tiles, blocks } = planted(inTileOrder([...scattered, { x: TILE * 5, z: 5, id: 40 }]), () => NO_SHAPE);
    expect(blocks.map((b) => b.visible)).toEqual([true, true, true, true, false]);
    tiles.show([whole], false);
    tiles.update(new THREE.Vector3(TILE * 5, 0, 0));
    expect(blocks.some((b) => b.visible)).toBe(false);
    tiles.show([whole], true);
    tiles.update(new THREE.Vector3(TILE * 5, 0, 0));
    expect(blocks.map((b) => b.visible)).toEqual([false, false, false, false, true]);
  });

  it('passes on a knocked-over tree, new colours, and a new shape', () => {
    const { whole, tiles, blocks } = planted(inTileOrder(scattered));
    const before = blocks.map((b) => [b.instanceMatrix.version, b.instanceColor!.version]);
    tiles.update(HERE);
    expect(blocks.map((b) => [b.instanceMatrix.version, b.instanceColor!.version])).toEqual(before);
    whole.setMatrixAt(0, new THREE.Matrix4().makeTranslation(1, 2, 3));
    whole.instanceMatrix.needsUpdate = true;
    whole.instanceColor!.needsUpdate = true;
    whole.geometry = new THREE.SphereGeometry();
    whole.castShadow = true;
    tiles.update(HERE);
    expect([...blocks[0].instanceMatrix.array.slice(12, 15)]).toEqual([1, 2, 3]);
    expect(blocks[0].instanceMatrix.version).toBeGreaterThan(before[0][0]);
    expect(blocks[0].instanceColor!.version).toBeGreaterThan(before[0][1]);
    expect(blocks.every((b) => b.geometry === whole.geometry && b.castShadow)).toBe(true);
  });

  it('draws the simple shape only in blocks with every plant far off', () => {
    let simple: THREE.BufferGeometry = new THREE.TetrahedronGeometry();
    const { whole, tiles, blocks } = planted(inTileOrder(scattered), () => simple);
    expect(blocks.every((b) => b.geometry === whole.geometry)).toBe(true);
    // Just over FAR east of the nearest plant in the eastern blocks: those are near, the western ones far.
    const camera = new THREE.Vector3(FAR + 50, 5, 0);
    tiles.update(camera);
    const nearest = (b: THREE.InstancedMesh) => Math.min(...Array.from({ length: b.count }, (_, i) => new THREE.Vector3().fromArray(b.instanceMatrix.array, i * 16 + 12).distanceTo(camera)));
    for (const b of blocks) if (b.geometry === simple) expect(nearest(b)).toBeGreaterThanOrEqual(FAR);
    expect(blocks.filter((b) => b.geometry === simple)).toHaveLength(2);
    simple = new THREE.OctahedronGeometry(); // the season changes
    tiles.update(camera);
    expect(blocks.filter((b) => b.geometry === simple)).toHaveLength(2);
    tiles.update(HERE);
    expect(blocks.every((b) => b.geometry === whole.geometry)).toBe(true);
  });
});

describe('the detailed trees near the camera', () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 5000); // looking along -z
  camera.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const places = [[0, -100], [0, 300], [60, -100], [150, -100]];
  const crowns = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), places.length);
  places.forEach(([x, z], i) => crowns.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
  const spots = places.map(([x, z]) => ({ x, z, y: 0, height: 20, radius: 4, conifer: false, shade: 0 })) as TreeSpot[];

  it('are drawn only in view, and just past its edge', () => {
    expect(inView({ crowns, spots }, [0, 1, 2, 3], view, 2)).toEqual([0, 2]);
  });

  it('reach further out of view when their shadows could fall into it', () => {
    expect(inView({ crowns, spots }, [0, 1, 2, 3], view, 100)).toEqual([0, 2, 3]);
  });
});
