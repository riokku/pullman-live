import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOSE_UP, NearAndFar } from '../src/peopleDetail';
import { buildPeople, gestureArms, LIMB, PEOPLE_LOOKS, peopleFinish, peopleSpecs, STRIDE, walkCycle } from '../src/peopleKit';

const looks = buildPeople();
const far = buildPeople(PEOPLE_LOOKS, 'far');
const specs = peopleSpecs();
const triangles = (look: THREE.BufferGeometry) => look.getIndex()!.count / 3;

describe('storybook people', () => {
  it('makes the same 36 looks every time', () => {
    expect(looks).toHaveLength(PEOPLE_LOOKS);
    expect(PEOPLE_LOOKS).toBe(36);
    expect(peopleSpecs()).toEqual(specs);
  });

  it('stands each look on the ground, grown-ups about 1.5 to 1.8 m tall and every sixth a child', () => {
    looks.forEach((look, i) => {
      const box = look.boundingBox!;
      expect(box.min.y).toBeCloseTo(0, 2);
      if (i % 6 === 5) expect(box.max.y).toBeLessThan(1.3);
      else {
        expect(box.max.y).toBeGreaterThan(1.5);
        expect(box.max.y).toBeLessThan(1.9);
      }
    });
  });

  it('keeps each look to a small budget of triangles', () => {
    for (const look of looks) {
      expect(triangles(look)).toBeLessThan(2200);
      expect(look.getAttribute('position').count).toBeLessThan(1500);
    }
    expect(looks.reduce((sum, look) => sum + triangles(look), 0) / looks.length).toBeLessThan(1750);
    for (const look of far) expect(triangles(look)).toBeLessThan(350);
  });

  it('rounds each look off: every corner faces a clear way, whichever shape is drawn', () => {
    for (const look of [...looks, ...far]) {
      const position = look.getAttribute('position'), normal = look.getAttribute('normal'), index = look.getIndex()!;
      const used = new Set(Array.from(index.array));
      for (const i of used) {
        expect(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i))).toBe(true);
        expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 3);
      }
    }
  });

  it('keeps the far shapes the same size, so nobody grows or shrinks as you near them', () => {
    far.forEach((look, i) => {
      const size = look.boundingBox!.max.y, near = looks[i].boundingBox!.max.y;
      // (A beanie's bobble is left off.)
      expect(Math.abs(size - near)).toBeLessThan(0.12);
      expect(look.boundingBox!.min.y).toBeCloseTo(0, 2);
      expect(look.userData.height).toBe(specs[i].height);
    });
  });

  it('gives the crowd plenty of variety', () => {
    const outfits = new Set(specs.map((s) => [s.hairStyle, s.top, s.bottom, s.hat, s.topColour].join()));
    expect(outfits.size).toBe(PEOPLE_LOOKS);
    expect(new Set(specs.map((s) => s.hairStyle)).size).toBe(8);
    expect(new Set(specs.map((s) => s.top)).size).toBe(6);
    expect(new Set(specs.map((s) => s.bottom)).size).toBe(3);
    expect(new Set(specs.map((s) => s.hat)).size).toBe(3);
    expect(new Set(specs.map((s) => s.skin)).size).toBe(6);
    expect(new Set(specs.filter((s) => s.height < 0.8).map((s) => s.skin)).size).toBe(6);
    for (const extra of ['backpack', 'bag', 'scarf', 'glasses', 'beard'] as const) {
      expect(specs.some((s) => s.extras.includes(extra))).toBe(true);
    }
  });

  it('keeps every look in its own colours (none takes the walker colour)', () => {
    for (const look of [...looks, ...far]) expect(Array.from(look.getAttribute('paint').array).every((p) => p === 0)).toBe(true);
  });

  it('hangs the legs from the hips and knees and the arms from the shoulders, scaled to the person', () => {
    [...looks, ...far].forEach((look, k) => {
      const i = k % PEOPLE_LOOKS;
      const height = specs[i].height;
      expect(look.userData.height).toBe(height);
      const limb = look.getAttribute('limb');
      const kinds = new Set<number>();
      for (let v = 0; v < limb.count; v++) {
        const w = limb.getW(v);
        const kind = Math.floor(w + 0.001);
        kinds.add(kind);
        if (kind === LIMB.leftThigh || kind === LIMB.rightThigh) expect(limb.getY(v)).toBeCloseTo(0.66 * height, 4);
        if (kind === LIMB.leftShin || kind === LIMB.rightShin) {
          expect(limb.getY(v)).toBeCloseTo(0.34 * height, 4);
          // The fraction is the knee-to-hip length, so the walk finds the hip above the knee.
          expect(w - kind).toBeCloseTo(0.32 * height, 4);
        }
        if (kind === LIMB.leftArm || kind === LIMB.rightArm) expect(limb.getY(v)).toBeCloseTo(1.17 * height, 4);
        // Left limbs on the left (+x, facing +z), right on the right.
        if (kind > 0) expect(Math.sign(limb.getX(v))).toBe(kind % 2 === 1 ? 1 : -1);
      }
      expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    });
  });

  it('takes a grown-up stride of about 1.2 m (two steps)', () => {
    expect(STRIDE).toBeCloseTo(1.2);
  });

  it('turns the way each limb faces along with it, before the light is worked out', () => {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    peopleFinish(material);
    walkCycle(material);
    gestureArms(material);
    expect(material.flatShading).toBe(false);
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = { vertexShader, fragmentShader, uniforms: {} };
    material.onBeforeCompile(shader as unknown as Parameters<typeof material.onBeforeCompile>[0], null as unknown as THREE.WebGLRenderer);
    const order = ['vec3 walkTurn(', '#include <beginnormal_vertex>', 'float gestureTurn =', 'float walkSwing =', '#include <defaultnormal_vertex>', '#include <begin_vertex>', 'walkBend), joint, walkSwing)', 'gestureTurn);\n#include <project_vertex>'];
    const found = order.map((part) => shader.vertexShader.indexOf(part));
    expect(found.every((at) => at >= 0)).toBe(true);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
    expect(shader.fragmentShader).toContain('diffuseColor.rgb = max(');
  });
});

describe('near and far people', () => {
  const ride = (count: number) => {
    const shape = buildPeople(1)[0];
    shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(count * 2).map((_, i) => i), 2));
    return new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(), count);
  };
  const stand = (all: THREE.InstancedMesh, i: number, z: number, size = 1) => all.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(0, 0, z));

  it('draws people by the camera closely and the rest simply, each with their own step, and the hidden ones not at all', () => {
    const all = ride(3);
    stand(all, 0, CLOSE_UP + 5);
    stand(all, 1, 5);
    stand(all, 2, 5, 0);
    const crowd = new NearAndFar([all], buildPeople(1, 'far'));
    const [near, far] = crowd.group.children as THREE.InstancedMesh[];
    crowd.update();
    // Before the first picture there's no telling where the camera is: everyone's near.
    expect([near.count, far.count, far.visible]).toEqual([2, 0, false]);
    const camera = new THREE.PerspectiveCamera();
    near.onBeforeRender(null as never, null as never, camera, near.geometry, all.material as THREE.Material, null as never);
    crowd.update();
    expect([near.count, far.count, near.visible, far.visible]).toEqual([1, 1, true, true]);
    expect(near.instanceMatrix.array[14]).toBe(5);
    expect(far.instanceMatrix.array[14]).toBe(CLOSE_UP + 5);
    expect(near.geometry.getAttribute('stride').getX(0)).toBe(2);
    expect(far.geometry.getAttribute('stride').getX(0)).toBe(0);
    for (const i of [0, 1]) stand(all, i, 0, 0);
    crowd.update();
    expect([near.visible, far.visible]).toEqual([false, false]);
  });

  it('manages without a look nobody has', () => {
    const crowd = new NearAndFar([undefined, ride(1)], buildPeople(2, 'far'));
    expect(crowd.group.children).toHaveLength(2);
  });
});
