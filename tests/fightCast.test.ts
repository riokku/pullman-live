import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { Fight, type Foe, type Hero, NO_WISH, ROLY, SWINGS } from '../src/invasion/fight';
import { FARMER_AREA, FARMER_SPECIAL, FARMER_SWINGS, farmerPose } from '../src/invasion/farmerPoses';
import { DRIFT_POSES, type DriftAct, driftPose, SNAP_POSES, type SnapAct, snapPose } from '../src/invasion/foePoses';
import { FARMER_JOINTS } from '../src/invasion/hold';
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
  it('are the Cook, the Farmer, Roly, Snap and Drift, people the height of people and foes shorter', () => {
    expect([...cast.keys()].sort()).toEqual(['cook', 'drift', 'farmer', 'roly', 'snap']);
    const tall = (name: string) => { const g = cast.get(name)!.geometry; g.computeBoundingBox(); return g.boundingBox!.max.y - g.boundingBox!.min.y; };
    expect(tall('cook')).toBeGreaterThan(1.4);
    expect(tall('cook')).toBeLessThan(2.3);
    expect(tall('roly')).toBeGreaterThan(0.9);
    expect(tall('roly')).toBeLessThan(1.6);
    expect(tall('farmer')).toBeGreaterThan(1.6);
    expect(tall('farmer')).toBeLessThan(2.1);
    for (const foe of ['snap', 'drift']) {
      expect(tall(foe), foe).toBeGreaterThan(1.1);
      expect(tall(foe), foe).toBeLessThan(1.7);
    }
  });

  it('are light enough to draw', () => {
    const triangles = (name: string) => cast.get(name)!.geometry.index!.count / 3;
    for (const hero of ['cook', 'farmer']) expect(triangles(hero), hero).toBeLessThanOrEqual(13000);
    for (const foe of ['roly', 'snap', 'drift']) expect(triangles(foe), foe).toBeLessThanOrEqual(3600);
  });

  it('share the Cook\'s joints, if they\'re heroes, and have the ones the effects need', () => {
    const joints = (name: string) => cast.get(name)!.bones.map((b) => b.name);
    expect(joints('farmer')).toEqual(expect.arrayContaining([...joints('cook').filter((n) => n !== 'shield'), 'bale', 'hat', 'beard']));
    expect(joints('snap')).toContain('mouth');
    expect(joints('drift')).toContain('nose');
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
    for (const act of ['free', 'dash', 'swing', 'charge', 'special', 'area', 'magic', 'hurt', 'down', 'cheer'] as Hero['act'][]) for (const swing of [0, 1, 2, 3]) for (let t = 0; t < 1.7; t += 0.05) for (const speed of [0, 0.4, 1]) {
      for (const air of [{}, { y: 1, vy: 8 }, { y: 1.5, vy: 0 }, { y: 0.3, vy: -9 }, { landed: 0.05 }]) steady(cookPose({ ...fight.hero, act, swing, t, ...air }, 3 + t, t * 9, speed).pose, bones('cook'));
    }
    const foe = { id: 3, x: 1, z: 1, y: 0, vx: 1, vz: 0, heading: 0, side: 1, rolled: 2, lasts: 1, hearts: 2 } as Foe;
    for (const act of ['arrive', 'walk', 'windup', 'roll', 'dizzy', 'stagger', 'skid', 'flung'] as Foe['act'][]) for (let t = 0; t < ROLY.windup; t += 0.05) steady(rolyPose({ ...foe, act, t }, t).pose, bones('roly'));
    steady(gloat(1), bones('roly'));
  });

  it('have a pose for every moment of the Farmer\'s, Snap\'s and Drift\'s moves too', () => {
    const { hero } = new Fight(ARENA, () => null, () => 0.5), bones = (name: string) => cast.get(name)!.bones.map((b) => b.name);
    for (const act of ['free', 'dash', 'swing', 'charge', 'special', 'area', 'magic', 'hurt', 'down', 'cheer'] as Hero['act'][]) for (const swing of [0, 1, 2, 3]) for (let t = 0; t < 1.7; t += 0.05) for (const speed of [0, 0.4, 1]) {
      for (const air of [{}, { y: 1, vy: 8 }, { y: 1.5, vy: 0 }, { y: 0.3, vy: -9 }, { landed: 0.05 }]) steady(farmerPose({ ...hero, act, swing, t, ...air }, 3 + t, t * 9, speed).pose, bones('farmer'));
    }
    for (const id of [1, 2]) for (let t = 0; t < 1.6; t += 0.02) {
      for (const act of ['arrive', 'walk', 'windup', 'spit', 'dizzy', 'skid', 'tangled', 'stagger', 'flung'] as SnapAct[]) steady(snapPose(act, t, 5 + t, id).pose, bones('snap'));
      for (const act of ['arrive', 'float', 'windup', 'dive', 'stuck', 'dizzy', 'tangled', 'stagger', 'flung'] as DriftAct[]) steady(driftPose(act, t, 5 + t, id).pose, bones('drift'));
    }
  });

  it('spins right round, twice, on the third blow, ending up facing the same way', () => {
    const { hero } = new Fight(ARENA, () => null, () => 0.5), end = SWINGS[2].until + 0.2;
    expect(cookPose({ ...hero, act: 'swing', swing: 2, t: end }, 0, 0, 0).spin).toBeCloseTo(4 * Math.PI, 5);
    expect(cookPose({ ...hero, act: 'swing', swing: 2, t: 0 }, 0, 0, 0).spin).toBeCloseTo(0, 5);
    // And four times on the powered one.
    const { spin } = cookPose({ ...hero, act: 'swing', swing: 3, t: SWINGS[3].next }, 0, 0, 0);
    expect(spin).toBeCloseTo(8 * Math.PI, 5);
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

describe('the Farmer\'s hammer', () => {
  const { hero } = new Fight(ARENA, () => null, () => 0.5), at = (rig: Rig, name: string) => new THREE.Vector3().setFromMatrixPosition(rig.bone[name].matrixWorld);
  const posed = (rig: Rig, h: Partial<Hero>) => { rig.pose(farmerPose({ ...hero, ...h }, 2, 0, 0).pose); rig.group.updateMatrixWorld(true); };

  it('is held by arms measured from the figure itself', () => {
    const bones = new Map(cast.get('farmer')!.bones.map((b) => [b.name, b.at]));
    for (const [name, where] of Object.entries(FARMER_JOINTS)) where.forEach((v, i) => expect(v, name).toBeCloseTo(bones.get(name)![i], 3));
  });

  it('is in both hands through every blow', () => {
    const rig = new Rig(cast.get('farmer')!), fist = new THREE.Vector3(...FARMER_JOINTS.tool).sub(new THREE.Vector3(...FARMER_JOINTS.handR)).multiply(new THREE.Vector3(-1, 1, 1));
    for (const swing of [0, 1, 2, 3]) for (let t = 0; t <= FARMER_SWINGS[swing].until; t += 0.01) {
      posed(rig, { act: 'swing', swing, t });
      const left = rig.bone.handL.localToWorld(fist.clone()), grip = at(rig, 'tool'), pole = at(rig, 'bale').sub(grip).normalize(), off = left.sub(grip);
      expect(off.addScaledVector(pole, -off.dot(pole)).length(), `swing ${swing} at ${t.toFixed(2)}`).toBeLessThan(0.09);
    }
  });

  it('lands when it says: out in front for the sweeps, on the road for the slam', () => {
    const rig = new Rig(cast.get('farmer')!);
    for (const swing of [0, 1, 3]) {
      posed(rig, { act: 'swing', swing, t: FARMER_SWINGS[swing].lands });
      const bale = at(rig, 'bale');
      expect(bale.z).toBeGreaterThan(1);
      expect(Math.abs(bale.x)).toBeLessThan(0.5);
    }
    const s = FARMER_SWINGS[2], high = (t: number) => { posed(rig, { act: 'swing', swing: 2, t }); return at(rig, 'bale').y - Math.min(at(rig, 'footL').y, at(rig, 'footR').y); };
    expect(high(s.lands * 0.6)).toBeGreaterThan(1.5);
    expect(high(s.lands)).toBeLessThan(0.4);
  });

  it('hops for the ripple and is down again as it lands, and whirls whole turns for the whirlwind', () => {
    const at = (act: string, t: number) => farmerPose({ ...hero, act: act as Hero['act'], t }, 2, 0, 0);
    expect(at('special', FARMER_SPECIAL.lands * 0.6).hop).toBeGreaterThan(0.4);
    for (const t of [0, FARMER_SPECIAL.lands, FARMER_SPECIAL.end]) expect(at('special', t).hop).toBe(0);
    expect(at('area', 0).spin).toBe(0);
    for (const t of [FARMER_AREA.releases, FARMER_AREA.end]) expect(at('area', t).spin / (2 * Math.PI)).toBeCloseTo(2, 5);
  });

  it('never jumps from one moment to the next', () => {
    const turned = (a: Pose, b: Pose, name: string) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(a[name] ?? [0, 0, 0]), 'YXZ')).angleTo(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(b[name] ?? [0, 0, 0]), 'YXZ')));
    for (const swing of [0, 1, 2, 3]) {
      let last: Pose | null = null;
      for (let t = 0; t < FARMER_SWINGS[swing].end; t += 1 / 240) {
        const { pose } = farmerPose({ ...hero, act: 'swing', swing, t }, 2, 0, 0);
        if (last) for (const name of ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'tool']) expect(turned(last, pose, name), `${name}, swing ${swing} at ${t.toFixed(3)}`).toBeLessThan(0.75);
        last = pose;
      }
    }
  });
});

describe('the wind-ups', () => {
  it('fill Snap\'s cheeks before it spits, and empty them after', () => {
    const cheek = (act: SnapAct, t: number) => snapPose(act, t, 3, 1).pose['cheekL.size']?.[0] ?? 1;
    expect(cheek('windup', SNAP_POSES.windup * 0.8)).toBeGreaterThan(1.8);
    const after = SNAP_POSES.peas.map((at) => cheek('spit', at + 0.02));
    after.forEach((size, i) => expect(size).toBeLessThan(i ? after[i - 1] : 1.8));
    expect(after.at(-1)).toBeLessThan(0.8);
  });

  it('tip Drift nose down for the dive, and leave it the right way up once it\'s free', () => {
    const tip = (act: DriftAct, t: number) => driftPose(act, t, 3, 1).pose.body?.[0] ?? 0;
    expect(tip('windup', DRIFT_POSES.windup * 0.5)).toBeLessThan(-0.3);
    expect(tip('dive', 0.2)).toBeGreaterThan(0.7);
    expect(tip('stuck', 0.5)).toBeGreaterThan(1.8);
    expect(tip('stuck', DRIFT_POSES.stuck)).toBeLessThan(0.2);
  });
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

it('opens the fight straight away by its own link', () => {
  expect(modeForLink('#invasion')).toBe('fight');
  expect(modeForLink('')).toBeNull();
  expect(NO_WISH.attack).toBe(false);
});
