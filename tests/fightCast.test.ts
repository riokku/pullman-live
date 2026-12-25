import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { Fight, type Foe, type Hero, NO_WISH, ROLY, SWINGS } from '../src/invasion/fight';
import { NearbyOnly } from '../src/invasion/nearby';
import { spaced } from '../src/invasion/neighbours';
import { cookPose, gloat, type Pose, rolyPose } from '../src/invasion/poses';
import { castFrom, type Figure, Rig } from '../src/invasion/rig';
import { modeForLink } from '../src/startScreen';

const ARENA = { x: 0, z: 0, alongX: 1, alongZ: 0, halfLength: 20, halfWidth: 8 };
let cast: Map<string, Figure>;
beforeAll(async () => {
  const file = readFileSync('public/models/invasion/cast.glb');
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  cast = castFrom((await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '')).scene);
});

const steady = (pose: Pose, bones: string[]) => {
  for (const [name, value] of Object.entries(pose)) {
    expect(bones, name).toContain(name.replace(/\.(at|size)$/, ''));
    expect(value.every(Number.isFinite), name).toBe(true);
  }
};

describe('the fighters', () => {
  it('are the Cook and Roly, about the height of a person and of a big dog', () => {
    expect([...cast.keys()].sort()).toEqual(['cook', 'roly']);
    const tall = (name: string) => { const g = cast.get(name)!.geometry; g.computeBoundingBox(); return g.boundingBox!.max.y - g.boundingBox!.min.y; };
    expect(tall('cook')).toBeGreaterThan(1.4);
    expect(tall('cook')).toBeLessThan(2.3);
    expect(tall('roly')).toBeGreaterThan(0.9);
    expect(tall('roly')).toBeLessThan(1.6);
  });

  it('are held by joints they have', () => {
    for (const { geometry, bones } of cast.values()) {
      const index = geometry.getAttribute('skinIndex'), weight = geometry.getAttribute('skinWeight');
      for (let i = 0; i < index.count; i++) {
        expect(Math.max(index.getX(i), index.getY(i), index.getZ(i), index.getW(i))).toBeLessThan(bones.length);
        expect(weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i)).toBeCloseTo(1, 3);
      }
    }
  });

  it('have a pose for every moment of every move, using only their own joints', () => {
    const fight = new Fight(ARENA, () => null, () => 0.5), bones = (name: string) => cast.get(name)!.bones.map((b) => b.name);
    for (const act of ['free', 'dash', 'swing', 'special', 'area', 'hurt', 'down', 'cheer'] as Hero['act'][]) for (const swing of [0, 1, 2]) for (let t = 0; t < 1.2; t += 0.05) for (const speed of [0, 0.4, 1]) {
      for (const air of [{}, { y: 1, vy: 8 }, { y: 1.5, vy: 0 }, { y: 0.3, vy: -9 }, { landed: 0.05 }]) steady(cookPose({ ...fight.hero, act, swing, t, ...air }, 3 + t, t * 9, speed).pose, bones('cook'));
    }
    const foe = { id: 3, x: 1, z: 1, y: 0, vx: 1, vz: 0, heading: 0, side: 1, rolled: 2, lasts: 1, hearts: 2 } as Foe;
    for (const act of ['arrive', 'walk', 'windup', 'roll', 'dizzy', 'stagger', 'skid', 'flung'] as Foe['act'][]) for (let t = 0; t < ROLY.windup; t += 0.05) steady(rolyPose({ ...foe, act, t }, t).pose, bones('roly'));
    steady(gloat(1), bones('roly'));
  });

  it('spins right round, twice, on the third blow, ending up facing the same way', () => {
    const { hero } = new Fight(ARENA, () => null, () => 0.5), end = SWINGS[2].until + 0.2;
    expect(cookPose({ ...hero, act: 'swing', swing: 2, t: end }, 0, 0, 0).spin).toBeCloseTo(4 * Math.PI, 5);
    expect(cookPose({ ...hero, act: 'swing', swing: 2, t: 0 }, 0, 0, 0).spin).toBeCloseTo(0, 5);
  });

  it('stand as they were sculpted until posed', () => {
    const rig = new Rig(cast.get('cook')!);
    rig.pose({});
    rig.group.updateMatrixWorld(true);
    const foot = new THREE.Vector3().setFromMatrixPosition(rig.bone.footL.matrixWorld);
    expect(foot.y).toBeGreaterThan(0);
    expect(foot.y).toBeLessThan(0.3);
  });
});

it('lays the treats’ cards side by side, on the screen', () => {
  expect(spaced([100, 600, 1100], 170, 1280)).toEqual([100, 600, 1100]);
  for (const [middles, room] of [[[480, 500, 520], 1280], [[-300, 10, 40], 390], [[380, 420, 900], 390]] as const) {
    const at = spaced(middles, 128, room);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThan(127);
    expect(at[0]).toBeGreaterThanOrEqual(63);
    expect(at[2]).toBeLessThanOrEqual(room - 63);
  }
});

describe('drawing only what is near the fight', () => {
  const box = new THREE.BoxGeometry(1, 1, 1, 12, 12, 12);

  it('keeps the copies nearby and puts the rest back afterwards', () => {
    const scene = new THREE.Scene(), many = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(), 30);
    for (let i = 0; i < 30; i++) { many.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i * 20, 0, 0)); many.setColorAt(i, new THREE.Color(i / 30, 0, 0)); }
    scene.add(many);
    scene.updateMatrixWorld(true);
    const nearby = new NearbyOnly(scene, 200, 0, 50), before = many.instanceMatrix;
    nearby.thin();
    nearby.thin();
    expect(many.count).toBe(5);
    const at = new THREE.Matrix4(), colour = new THREE.Color();
    many.getMatrixAt(0, at);
    many.getColorAt(0, colour);
    expect(at.elements[12]).toBe(160);
    expect(colour.r).toBeCloseTo(8 / 30, 5);
    nearby.restore();
    expect(many.count).toBe(30);
    expect(many.instanceMatrix).toBe(before);
  });

  it('trims one big shape, but not the ground, which casts no shadow', () => {
    const long = (casts: boolean) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(1000, 1, 1, 1000), new THREE.MeshBasicMaterial()); mesh.castShadow = casts; return mesh; };
    const scene = new THREE.Scene(), wall = long(true), ground = long(false), whole = wall.geometry, all = whole.index!.count;
    whole.clearGroups();
    ground.geometry.clearGroups();
    scene.add(wall, ground);
    scene.updateMatrixWorld(true);
    const nearby = new NearbyOnly(scene, 0, 0, 50);
    nearby.thin();
    expect(wall.geometry.index!.count).toBeLessThan(all * 0.15);
    expect(ground.geometry.index!.count).toBe(all);
    nearby.restore();
    expect(wall.geometry).toBe(whole);
  });
});

it('opens the fight only by its own link', () => {
  expect(modeForLink('#invasion')).toBe('fight');
  expect(modeForLink('')).toBeNull();
  expect(NO_WISH.attack).toBe(false);
});
