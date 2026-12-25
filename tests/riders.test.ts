import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildCar, DRIVE_CARS, seatsOf, TRACTOR_SEATS, TRAFFIC_CARS } from '../src/carKit';
import { CAR_MODELS, flattenCar } from '../src/drive/carModels';
import { leanOutOf, Riders, seatedPerson, SITTING_HEIGHT } from '../src/drive/riders';
import { CHILD, driverOfYours, townspeople, usePeople } from '../src/peopleKit';
import { readTownsfolk } from './townsfolk';

const partNames = (root: THREE.Object3D) => {
  const names: string[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) names.push((o.material as THREE.Material).name); });
  return names;
};

describe('the people in the car you drive', async () => {
  const town = await readTownsfolk();
  usePeople(town);

  it('swaps a plain driver for you once the people have downloaded', () => {
    usePeople([]);
    const riders = new Riders(new THREE.MeshLambertMaterial());
    riders.seat(seatsOf(DRIVE_CARS.taxi));
    const triangles = () => { let n = 0; riders.group.traverse((o) => { if (o instanceof THREE.Mesh) n += o.geometry.getIndex()?.count ?? 0; }); return n; };
    const plain = triangles(), parts = riders.group.children.length;
    usePeople(town);
    riders.update(0, 0, 0.016);
    expect(triangles()).toBeGreaterThan(plain + 5000);
    expect(riders.group.children).toHaveLength(parts);
  });

  it('sits a person down: hips at the origin, knees forward, and the arms apart', () => {
    const seated = seatedPerson(driverOfYours());
    seated.body.computeBoundingBox();
    const box = seated.body.boundingBox!;
    expect(box.max.z).toBeGreaterThan(0.3);
    expect(box.max.y).toBeGreaterThan(0.85);
    expect(box.max.y).toBeLessThanOrEqual(SITTING_HEIGHT + 0.001);
    expect(box.min.y).toBeGreaterThan(-0.55);
    for (const arm of seated.arms) expect(arm.getAttribute('position').count).toBeGreaterThan(0);
    expect(seated.shoulders[0].x).toBeGreaterThan(0);
    expect(seated.shoulders[1].x).toBeLessThan(0);
  });

  it('sits every grown-up under the roof, with any skirt or coat over the lap, not down through the seat', () => {
    for (const person of townspeople().filter((p) => p.height > CHILD)) {
      const { body, arms } = seatedPerson(person, 0.7, 0.1);
      const position = body.getAttribute('position');
      let lowest = 0, highest = 0;
      for (let i = 0; i < position.count; i++) {
        highest = Math.max(highest, position.getY(i));
        // (Behind the knees there's nothing but the seat.)
        if (position.getZ(i) < 0.12) lowest = Math.min(lowest, position.getY(i));
      }
      expect(highest, person.name).toBeLessThanOrEqual(SITTING_HEIGHT + 0.001);
      expect(lowest, person.name).toBeGreaterThan(-0.26);
      for (const arm of arms) expect(arm.getIndex()!.count).toBeGreaterThan(30);
    }
  });

  it('puts the driver on the left, their head under the roof and the wheel in front of them', () => {
    for (const spec of Object.values(DRIVE_CARS)) {
      const seats = seatsOf(spec);
      const roof = Math.max(...spec.cabin.map(([, y]) => y)) - 0.1;
      expect(seats.driver[0]).toBeGreaterThan(0);
      expect(seats.driver[1] + SITTING_HEIGHT * seats.size).toBeLessThan(roof);
      expect(seats.wheel[2]).toBeGreaterThan(seats.driver[2]);
      expect(seats.wheel[1]).toBeGreaterThan(spec.belt);
      expect(seats.passenger![0]).toBeLessThan(0);
    }
  });

  it('seats a passenger in the back of the taxi and hatchback, beside the driver in the pickup, and nowhere on the tractor', () => {
    expect(seatsOf(DRIVE_CARS.taxi).passenger![2]).toBeLessThan(seatsOf(DRIVE_CARS.taxi).driver[2] - 0.5);
    expect(seatsOf(DRIVE_CARS.hatchback).passenger![2]).toBeLessThan(seatsOf(DRIVE_CARS.hatchback).driver[2] - 0.5);
    expect(seatsOf(DRIVE_CARS.pickup).passenger![2]).toBe(seatsOf(DRIVE_CARS.pickup).driver[2]);
    expect(TRACTOR_SEATS.passenger).toBeNull();
    expect(CAR_MODELS.tractor.seats).toBe(TRACTOR_SEATS);
  });

  it('opens up the cabins of the cars you drive, but not the traffic', () => {
    expect(partNames(buildCar(DRIVE_CARS.taxi))).toContain('taxi_seat');
    for (const spec of TRAFFIC_CARS) expect(partNames(buildCar(spec))).not.toContain(`${spec.name}_seat`);
  });

  it('puts the glass last in a car you drive, so it can be drawn see-through', () => {
    const car = flattenCar(buildCar(DRIVE_CARS.hatchback));
    const glass = car.getAttribute('glass');
    let first = -1, after = 0;
    for (let i = 0; i < glass.count; i++) {
      if (glass.getX(i) > 0 && first < 0) first = i;
      if (first >= 0 && glass.getX(i) === 0) after++;
    }
    expect(first).toBeGreaterThan(0);
    expect(after).toBe(0);
  });

  it('leans the riders out of a corner, more the faster you go', () => {
    expect(leanOutOf(1, 20)).toBeLessThan(0);
    expect(leanOutOf(-1, 20)).toBeGreaterThan(0);
    expect(Math.abs(leanOutOf(1, 4))).toBeLessThan(Math.abs(leanOutOf(1, 20)));
    expect(leanOutOf(0, 20)).toBeCloseTo(0);
  });
});
