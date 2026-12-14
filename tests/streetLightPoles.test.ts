import { describe, expect, it } from 'vitest';
import type { MapBuilding, MapRoad } from '../src/data';
import * as THREE from 'three';
import { ARM_REACH, buildStreetLightPoles, POLE_BEHIND_CURB, streetLightPlaces, streetLightShape, type StreetLight } from '../src/streetLightPoles';
import { CURB_WIDTH } from '../src/curbs';

/** A 300 m minor street running east along z = 0, 8 m wide. */
const STREET: MapRoad = { k: 'minor', w: 8, p: [0, 0, 300, 0] };
/** How far behind the street's middle a pole stands. */
const POLE_OUT = STREET.w / 2 + CURB_WIDTH + POLE_BEHIND_CURB;

const place = (roads: MapRoad[] = [STREET], buildings: MapBuilding[] = [], trunks: { x: number; z: number }[] = []): StreetLight[] =>
  streetLightPlaces({ roads, buildings }, undefined, trunks);

describe('street light poles', () => {
  it('stand every 60 m along a minor street, on alternate sides, just behind the curb', () => {
    const lights = place();
    expect(lights.map((l) => Math.round(l.pole!.x))).toEqual([30, 90, 150, 210, 270]);
    expect(lights.map((l) => Math.sign(l.pole!.z))).toEqual([1, -1, 1, -1, 1]);
    for (const l of lights) expect(Math.abs(l.pole!.z)).toBeCloseTo(POLE_OUT);
  });

  it('hold their light out over the street, at the end of the arm', () => {
    for (const l of place()) {
      expect(Math.abs(l.z)).toBeCloseTo(POLE_OUT - ARM_REACH);
      expect(Math.abs(l.z)).toBeLessThan(Math.abs(l.pole!.z));
      // Turned to face the street: the arm (+z before turning) points back across it.
      expect(Math.sign(Math.cos(l.pole!.heading))).toBe(-Math.sign(l.pole!.z));
    }
  });

  it('come more often along a major street', () => {
    expect(place([{ ...STREET, k: 'major' }])).toHaveLength(8);
  });

  it('are left off a bridge, whose lights keep their glow over the railing', () => {
    const lights = place([{ ...STREET, b: 1 }]);
    expect(lights).toHaveLength(5);
    for (const l of lights) expect(l.pole).toBeNull();
  });

  it('move along, clear of a tree trunk or a crossing street', () => {
    const [moved] = place([STREET], [], [{ x: 30.2, z: POLE_OUT }]);
    expect(Math.abs(moved.pole!.x - 30)).toBeGreaterThanOrEqual(3);
    const crossing: MapRoad = { k: 'minor', w: 8, p: [30, -50, 30, 50] };
    const [first] = place([STREET, crossing]);
    expect(Math.abs(first.pole!.x - 30)).toBeGreaterThan(4 + CURB_WIDTH);
  });

  it("move along, off a house's front walk on their side of the street", () => {
    // A house door 12 m south of the street's middle at x = 30, its walk running north to the street.
    const door = { x: 30, z: 12, nx: 0, nz: -1 };
    const [first] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [door]);
    expect(Math.sign(first.pole!.z)).toBe(1);
    expect(Math.abs(first.pole!.x - 30)).toBeGreaterThanOrEqual(3);
    // A walk on the far side of the street doesn't move it.
    const across = { x: 30, z: -12, nx: 0, nz: 1 };
    const [still] = streetLightPlaces({ roads: [STREET], buildings: [] }, undefined, [], [across]);
    expect(still.pole!.x).toBeCloseTo(30);
  });

  it('are left out where nothing near is clear', () => {
    // A long building right behind the curb on the south side (z > 0), where the first light goes.
    const wall: MapBuilding = { p: [10, 5, 60, 5, 60, 20, 10, 20, 10, 5], h: 6, k: 'retail' };
    const lights = place([STREET], [wall]);
    expect(lights.some((l) => l.pole && l.pole.x > 10 && l.pole.x < 60 && l.pole.z > 0)).toBe(false);
    expect(lights).toHaveLength(4);
  });

  it('are a light model, wooden or metal', () => {
    for (const kind of ['wood', 'metal'] as const) {
      const triangles = streetLightShape(kind).getAttribute('position').count / 3;
      expect(triangles).toBeLessThan(300);
    }
  });

  it('stand on metal poles where asked, and wooden ones elsewhere, every light keeping its lens', () => {
    const lights = place();
    const group = buildStreetLightPoles(lights, () => 0, (x) => (x > 100 ? 'metal' : 'wood'));
    const count = (name: string) => (group.getObjectByName(name) as THREE.InstancedMesh).count;
    expect(count('street-light-pole')).toBe(2);
    expect(count('street-light-metal-pole')).toBe(3);
    expect(count('street-light-lens')).toBe(5);
    // Wooden unless told otherwise.
    const plain = buildStreetLightPoles(lights, () => 0);
    expect((plain.getObjectByName('street-light-metal-pole') as THREE.InstancedMesh).count).toBe(0);
  });
});
