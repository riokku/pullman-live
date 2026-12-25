import { statSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOSE_UP, NEARBY, NearAndFar } from '../src/peopleDetail';
import { buildPeople, CHILD, type Detail, dressed, driverOfYours, gestureArms, LIMB, PEOPLE_URL, peopleFinish, STRIDE, townspeople, usePeople, walkCycle } from '../src/peopleKit';
import { readTownsfolk } from './townsfolk';

const DETAILS: Detail[] = ['close', 'near', 'far'];
const triangles = (look: THREE.BufferGeometry) => look.getIndex()!.count / 3;

// (Before the people have downloaded.)
const standIns = { people: townspeople(), driver: driverOfYours(), shapes: DETAILS.map((detail) => buildPeople(detail)) };

describe('the townspeople', async () => {
  const everyone = await readTownsfolk();
  usePeople(everyone);
  const people = townspeople();
  const shapes = everyone.flatMap((p) => DETAILS.map((detail) => ({ p, detail, shape: p.shapes[detail] })));

  it('draws a plain figure until the people have downloaded, so nobody is missing', () => {
    expect(standIns.people).toHaveLength(1);
    expect(standIns.driver).toBe(standIns.people[0]);
    for (const shape of standIns.shapes) expect(shape).toHaveLength(1);
  });

  it('has twenty-four people about town, and you at the wheel', () => {
    expect(people).toHaveLength(24);
    expect(new Set(everyone.map((p) => p.name)).size).toBe(25);
    expect(driverOfYours().name).toBe('you');
    expect(people).not.toContain(driverOfYours());
  });

  it('stands everyone on the ground, grown-ups about 1.35 to 2 m tall (hats and all) and a few of them children', () => {
    for (const { p, detail, shape } of shapes) {
      const box = shape.boundingBox!;
      expect(box.min.y, `${p.name} ${detail}`).toBeCloseTo(0, 1);
      expect(box.max.y, p.name).toBeGreaterThan(p.height > CHILD ? 1.35 : 1);
      expect(box.max.y, p.name).toBeLessThan(p.height > CHILD ? 2 : 1.45);
    }
    const children = people.filter((p) => p.height <= CHILD);
    expect(children.length).toBeGreaterThanOrEqual(2);
    expect(children.length).toBeLessThan(people.length / 4);
  });

  it('keeps each person to a small budget of triangles, and all of them to a small download', () => {
    for (const { p } of shapes) {
      expect(triangles(p.shapes.close)).toBeLessThan(6200);
      expect(triangles(p.shapes.near)).toBeLessThan(1600);
      expect(triangles(p.shapes.far)).toBeLessThan(360);
    }
    expect(statSync(`public/${PEOPLE_URL}`).size).toBeLessThan(1.6e6);
  });

  it('gives every corner a clear way to face', () => {
    for (const { shape } of shapes) {
      const position = shape.getAttribute('position'), normal = shape.getAttribute('normal');
      let bad = 0;
      for (let i = 0; i < position.count; i++) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        if (!Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)) || Math.abs(length - 1) > 0.06) bad++;
      }
      expect(bad).toBe(0);
    }
  });

  it('lets some wear another colour, and says what colour that garment really is', () => {
    const changing = people.filter((p) => p.garment);
    expect(changing.length).toBeGreaterThan(8);
    expect(changing.length).toBeLessThan(people.length);
    for (const { p, shape } of shapes) expect(Array.from(shape.getAttribute('paint').array).some((v) => v === 1)).toBe(!!p.garment);
    // Drawn on their own, the garment is painted in and the shared shape left alone.
    const [p] = changing, own = dressed(p);
    expect(own.getAttribute('color')).not.toBe(p.shapes.close.getAttribute('color'));
    const plain = people.find((q) => !q.garment)!;
    expect(dressed(plain).getAttribute('color')).toBe(plain.shapes.close.getAttribute('color'));
  });

  it('hangs the legs from the hips and knees and the arms from the shoulders', () => {
    for (const { p, detail, shape } of shapes) {
      const limb = shape.getAttribute('limb'), give = shape.getAttribute('give'), kinds = new Set<number>();
      const joints = new Map<number, string>();
      // Counted, as a check for each of a few hundred thousand points takes seconds.
      let outOfRange = 0, astray = 0;
      for (let v = 0; v < limb.count; v++) {
        const w = limb.getW(v), kind = Math.floor(w + 0.001);
        kinds.add(kind);
        for (const k of [0, 1, 2]) { const g = give.getComponent(v, k); if (!(g >= 0 && g <= 1)) outOfRange++; }
        if (kind === LIMB.body) continue;
        // One joint each, on its own side (left is +x, facing +z), at a sensible height.
        const joint = [limb.getX(v), limb.getY(v), limb.getZ(v), w].join();
        if ((joints.get(kind) ?? joint) !== joint) astray++;
        joints.set(kind, joint);
      }
      expect([outOfRange, astray], `${p.name} ${detail}`).toEqual([0, 0]);
      // (Far off, a long skirt may hide the thighs.)
      for (const kind of detail === 'far' ? [0, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6]) expect(kinds.has(kind), `${p.name} ${detail} ${kind}`).toBe(true);
      for (const [kind, joint] of joints) {
        const [x, y, , w] = joint.split(',').map(Number), at = y / p.height;
        expect(Math.sign(x)).toBe(kind % 2 === 1 ? 1 : -1);
        if (kind === LIMB.leftThigh || kind === LIMB.rightThigh) { expect(at).toBeGreaterThan(0.6); expect(at).toBeLessThan(0.85); }
        if (kind === LIMB.leftShin || kind === LIMB.rightShin) {
          expect(at).toBeGreaterThan(0.3);
          expect(at).toBeLessThan(0.5);
          expect(w - kind).toBeGreaterThan(0.2 * p.height);
        }
        if (kind === LIMB.leftArm || kind === LIMB.rightArm) { expect(at).toBeGreaterThan(1); expect(at).toBeLessThan(1.3); }
      }
    }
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
    const shape = buildPeople()[0];
    shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(count * 2).map((_, i) => i), 2));
    return new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(), count);
  };
  const stand = (all: THREE.InstancedMesh, i: number, z: number, size = 1) => all.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(0, 0, z));

  it('draws people more simply the further off they are, each with their own step, and the hidden ones not at all', () => {
    const all = ride(4);
    stand(all, 0, NEARBY + 5);
    stand(all, 1, 5);
    stand(all, 2, 5, 0);
    stand(all, 3, CLOSE_UP + 5);
    const crowd = new NearAndFar([all], buildPeople('near').slice(0, 1), buildPeople('far').slice(0, 1));
    const [close, near, far] = crowd.group.children as THREE.InstancedMesh[];
    crowd.update();
    // Before the first picture there's no telling where the camera is: nobody's close up.
    expect([close.count, near.count, far.count, far.visible]).toEqual([0, 3, 0, false]);
    const camera = new THREE.PerspectiveCamera();
    near.onBeforeRender(null as never, null as never, camera, near.geometry, all.material as THREE.Material, null as never);
    crowd.update();
    expect([close.count, near.count, far.count]).toEqual([1, 1, 1]);
    expect([close, near, far].map((m) => m.instanceMatrix.array[14])).toEqual([5, CLOSE_UP + 5, NEARBY + 5]);
    expect([close, near, far].map((m) => m.geometry.getAttribute('stride').getX(0))).toEqual([2, 6, 0]);
    for (const i of [0, 1, 3]) stand(all, i, 0, 0);
    crowd.update();
    expect([close.visible, near.visible, far.visible]).toEqual([false, false, false]);
  });

  it('manages without a look nobody has', () => {
    const crowd = new NearAndFar([undefined, ride(1)], buildPeople('near').slice(0, 2), buildPeople('far').slice(0, 2));
    expect(crowd.group.children).toHaveLength(3);
  });
});
