import { statSync } from 'node:fs';
import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { NearAndFar } from '../src/peopleDetail';
import { buildPeople, outdoors, townspeople, usePeople, useWinterClothes, WINTER_PEOPLE_URL, wrapUp, wrapUpFor } from '../src/peopleKit';
import { readTownsfolk } from './townsfolk';

describe('dressing for the cold', async () => {
  const winter = await readTownsfolk(WINTER_PEOPLE_URL);
  usePeople(await readTownsfolk());
  afterAll(async () => { await wrapUp(false); });
  /** Wraps everyone up as if their winter clothes had just downloaded. (There's nothing to download from here.) */
  const wrapEveryoneUp = async () => { await wrapUp(true).catch(() => {}); useWinterClothes(winter); };

  it('is for winter, and for snow at any time of year', () => {
    expect(wrapUpFor('winter', false)).toBe(true);
    expect(wrapUpFor('spring', true)).toBe(true);
    for (const season of ['spring', 'summer', 'fall'] as const) expect(wrapUpFor(season, false)).toBe(false);
  });

  it('has winter clothes for everyone about town, and nobody else', () => {
    expect(winter.map((p) => p.name).sort()).toEqual(townspeople().map((p) => p.name).sort());
  });

  it('keeps everyone as they were: as tall, their hips and shoulders where they were, so they walk the same', () => {
    for (const p of winter) {
      const own = townspeople().find((q) => q.name === p.name)!;
      expect(p.height, p.name).toBe(own.height);
      for (const detail of ['close', 'near', 'far'] as const) {
        expect(p.shapes[detail].boundingBox!.min.y, p.name).toBeCloseTo(0, 1);
        expect(p.shapes[detail].getIndex()!.count, p.name).toBeLessThan(own.shapes[detail].getIndex()!.count * 1.08);
      }
    }
  });

  it('is a small download', () => {
    expect(statSync(`public/${WINTER_PEOPLE_URL}`).size).toBeLessThan(1.6e6);
  });

  it('wears what it has until the winter clothes come, and again once it is warm', async () => {
    await wrapUp(true).catch(() => {});
    expect(outdoors()).toEqual(townspeople());
    useWinterClothes(winter);
    expect(outdoors().map((p) => p.name)).toEqual(townspeople().map((p) => p.name));
    for (const p of outdoors()) expect(winter).toContain(p);
    await wrapUp(false);
    expect(outdoors()).toEqual(townspeople());
  });

  it('changes people where they stand: in the same places and colours, mid-step', async () => {
    const meshes = buildPeople().map((shape) => {
      shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array([1, 0.5]), 2));
      const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial(), 1);
      mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(3, 0, 4));
      mesh.setColorAt(0, new THREE.Color('#b84a4a'));
      return mesh;
    });
    const crowd = new NearAndFar(meshes, buildPeople('near'), buildPeople('far'));
    crowd.update();
    await wrapEveryoneUp();
    crowd.changeClothes();
    crowd.update();
    const drawn = crowd.group.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.visible);
    expect(drawn).toHaveLength(townspeople().length);
    drawn.forEach((mesh, i) => {
      expect(Object.values(outdoors()[i].shapes).some((shape) => shape.getAttribute('position') === mesh.geometry.getAttribute('position'))).toBe(true);
      expect([...mesh.geometry.getAttribute('stride').array]).toEqual([1, 0.5]);
      expect(mesh.instanceMatrix.array[12]).toBe(3);
      expect(mesh.instanceColor!.getX(0)).toBeCloseTo(new THREE.Color('#b84a4a').r);
    });
  });
});
