import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Dusk } from '../src/invasion/dusk';

it('darkens the town for a spell, then puts every light back just as it was', () => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#ffe3b3', 2.1), wall = new THREE.MeshBasicMaterial();
  scene.add(sun);
  const dusk = new Dusk(scene, [wall]), was = sun.color.getHex();
  for (let i = 0; i < 60; i++) dusk.update(1 / 60, 0.7);
  expect(sun.intensity).toBeLessThan(1.2);
  expect(wall.color.r).toBeLessThan(0.8);
  for (let i = 0; i < 90; i++) dusk.update(1 / 60, 0);
  expect([sun.intensity, sun.color.getHex(), wall.color.getHex()]).toEqual([2.1, was, 0xffffff]);
  for (let i = 0; i < 60; i++) dusk.update(1 / 60, 0.7);
  dusk.lift();
  expect([sun.intensity, sun.color.getHex(), wall.color.getHex()]).toEqual([2.1, was, 0xffffff]);
});
