import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PEOPLE_MODEL_URL, peopleLooks } from '../src/peopleModels';

const mat = (name: string, colour: string) => Object.assign(new THREE.MeshStandardMaterial({ color: colour }), { name });

describe('peopleLooks', () => {
  it('makes one look per person, with only their top painted', () => {
    const root = new THREE.Group();
    for (const name of ['a', 'b']) {
      const person = new THREE.Group();
      person.add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2).translate(0, 1.2, 0), mat(`${name}_shirt`, '#ffffff')));
      person.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2).translate(0, 1.6, 0), mat(`${name}_skin`, '#d4a079')));
      root.add(person);
    }
    const looks = peopleLooks(root);
    expect(looks).toHaveLength(2);
    const paint = Array.from(looks[0].getAttribute('paint').array);
    expect(paint.filter((p) => p === 1)).toHaveLength(36);
    expect(paint.filter((p) => p === 0)).toHaveLength(36);
  });

  it("keeps each person's own size and place (the packed file stores them on the node)", () => {
    const root = new THREE.Group();
    const person = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('a_shirt', '#ffffff'));
    body.scale.setScalar(1.75);
    person.add(body);
    root.add(person);
    root.position.set(10, 0, 0); // where the file sits doesn't matter
    const box = peopleLooks(root)[0].boundingBox!;
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(1.75);
    expect(box.min.x).toBeCloseTo(-0.875);
  });

  it('points at the model in public/', () => {
    expect(PEOPLE_MODEL_URL).toBe('models/people/people.glb');
  });
});
