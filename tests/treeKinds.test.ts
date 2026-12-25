import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LEAFY, TREE_KINDS, treeKind, treeSetting, type TreeSetting } from '../src/treeKinds';
import { TREE_MODELS_URL, treeShape } from '../src/treeModels';

const setting = (over: Partial<Record<keyof TreeSetting, boolean>> = {}): TreeSetting => ({
  byCreek: () => over.byCreek ?? false,
  amongHouses: () => over.amongHouses ?? true,
  inWoods: () => over.inWoods ?? false,
});
const tree = (height: number, radius: number, conifer: boolean) => ({ x: 0, z: 0, height, radius, conifer });

describe('which kind each tree is', () => {
  it('makes evergreens among houses mostly spruces, with the odd pine', () => {
    expect(treeKind(tree(12, 3, true), setting(), 0.5)).toBe('spruce');
    expect(treeKind(tree(12, 3, true), setting(), 0.1)).toBe('pine');
  });

  it('makes evergreens in the woods, out on the hills and the very tallest ponderosa pines', () => {
    expect(treeKind(tree(12, 3, true), setting({ inWoods: true }), 0.5)).toBe('pine');
    expect(treeKind(tree(12, 3, true), setting({ amongHouses: false }), 0.5)).toBe('pine');
    expect(treeKind(tree(26, 4, true), setting(), 0.5)).toBe('pine');
  });

  it('makes a spruce of any tree the photos show to be one', () => {
    expect(treeKind({ ...tree(26, 4, true), spruce: true }, setting({ inWoods: true }), 0.1)).toBe('spruce');
  });

  it('makes leafy trees by the creeks cottonwoods, tall narrow ones poplars, and the rest round', () => {
    expect(treeKind(tree(14, 5, false), setting({ byCreek: true }), 0.5)).toBe('cottonwood');
    expect(treeKind(tree(16, 2.5, false), setting(), 0.5)).toBe('poplar');
    expect(treeKind(tree(8, 1.2, false), setting(), 0.5)).toBe('maple'); // too small for a poplar
    expect(treeKind(tree(12, 4.5, false), setting(), 0.5)).toBe('maple');
  });

  it('only turns the leafy kinds with the seasons', () => {
    expect(TREE_KINDS.filter((k) => LEAFY[k])).toEqual(['maple', 'poplar', 'cottonwood']);
  });

  it('reads creeks, houses and woods from the map', () => {
    const map = {
      waterways: [{ w: 5, p: [0, 0, 100, 0] }],
      buildings: [{ p: [500, 500, 510, 500, 510, 510], h: 6, k: 'house' }],
      areas: [{ k: 'wood' as const, p: [-400, -400, -300, -400, -300, -300, -400, -300, -400, -400] }],
    };
    const s = treeSetting(map, { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 });
    expect(s.byCreek(50, 15)).toBe(true);
    expect(s.byCreek(50, 80)).toBe(false);
    expect(s.amongHouses(530, 540)).toBe(true);
    expect(s.amongHouses(0, 0)).toBe(false);
    expect(s.inWoods(-350, -350)).toBe(true);
    expect(s.inWoods(-250, -350)).toBe(false);
  });
});

describe('tree models', () => {
  it('has one small file with every kind', () => {
    const file = `public/${TREE_MODELS_URL}`;
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(60_000);
  });

  it('splits a tree into its crown (light and shade only) and its trunk', () => {
    const tree = new THREE.Group();
    const leaf = new THREE.MeshStandardMaterial({ color: '#7fb05a', name: 'maple_leaf' });
    const shade = new THREE.MeshStandardMaterial({ color: '#66924a', name: 'maple_leaf_shade' });
    const bark = new THREE.MeshStandardMaterial({ color: '#6b4e3a', name: 'maple_bark' });
    const top = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 8).translate(0, 9, 0), leaf);
    const under = new THREE.Mesh(new THREE.BoxGeometry(6, 2, 6).translate(0, 7, 0), shade);
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 0.4).translate(0, 3, 0), bark);
    tree.add(top, under, trunk);
    tree.updateMatrixWorld(true);

    const shape = treeShape(tree);
    expect(shape.height).toBeCloseTo(10);
    expect(shape.crownMiddle).toBeCloseTo(8);
    expect(shape.radius).toBeCloseTo(Math.hypot(4, 4));
    expect(shape.crown.getAttribute('position').count).toBe(72);
    expect(shape.trunk.getAttribute('position').count).toBe(36);
    const colours = shape.crown.getAttribute('color');
    expect(colours.getX(0)).toBeCloseTo(1); // the brightest leaves are white, to take the season's colour
    expect(colours.getX(71)).toBeLessThan(0.9); // the underside is in shade
    expect(colours.getX(71)).toBe(colours.getY(71)); // grey
  });

  it("keeps each tree's own size and height (the packed file stores them on the tree)", () => {
    const file = new THREE.Group();
    file.position.set(50, 0, 0); // where the tree sits in the file is left out
    const tree = new THREE.Group();
    // Packed: the shape is squeezed into a 2 m box, and the tree carries its real size and height.
    tree.scale.setScalar(5.7);
    tree.position.set(0, 5.7, 0);
    tree.add(new THREE.Mesh(new THREE.BoxGeometry(2, 0.8, 2).translate(0, 0.6, 0), new THREE.MeshStandardMaterial({ name: 'maple_leaf' })));
    tree.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1).translate(0, -0.4, 0), new THREE.MeshStandardMaterial({ name: 'maple_bark' })));
    file.add(tree);
    file.updateMatrixWorld(true);

    const shape = treeShape(tree);
    expect(shape.height).toBeCloseTo(5.7 + 1.0 * 5.7); // the crown's top, 11.4 m up
    expect(shape.radius).toBeCloseTo(Math.hypot(5.7, 5.7));
    const trunk = new THREE.Box3().setFromBufferAttribute(shape.trunk.getAttribute('position') as THREE.BufferAttribute);
    expect(trunk.min.y).toBeCloseTo(0); // standing on the ground, not half underground
  });
});
