import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { ERRANDS, ErrandRun, LOAD_POINTS, MOST_QUICK, wayThere } from '../src/drive/errands';
import { FAST, Plough, snowyMorning, STRETCHES } from '../src/drive/plough';
import { PloughPicture } from '../src/drive/ploughPicture';
import { pointOn } from '../src/drive/busRun';

const STILL = { side: 0, along: 0, knock: 0 };
/** Drives a 1,000 m way at `speed(at)`, `across(at)` off the line; gives back the plough and how many stretches were lost. */
function drive(speed: (at: number) => number, across: (at: number) => number = () => 0) {
  const plough = new Plough();
  let lost = 0;
  for (let at = 0; at < 1000;) {
    const v = speed(at);
    at += Math.max(1, v) / 30;
    if (plough.update(1 / 30, STILL, { progress: at, across: across(at), speed: v, length: 1000 })) lost++;
  }
  return { plough, lost };
}

describe('ploughing the way to school', () => {
  it('clears every stretch if you keep to the line and under the limit', () => {
    expect(drive(() => FAST - 1)).toMatchObject({ lost: 0, plough: { left: STRETCHES } });
  });

  it('leaves the stretches you rush or wander off snowy', () => {
    expect(drive((at) => (at > 200 && at < 400 ? 20 : 10)).lost).toBe(2);
    expect(drive(() => 10, (at) => (at > 500 && at < 600 ? 8 : 0)).lost).toBe(1);
    // A moment too fast is let off.
    expect(drive((at) => (at % 100 < 20 ? 15 : 10)).lost).toBe(0);
  });

  it('counts a shortcut as unploughed, one stretch at a time', () => {
    const plough = new Plough(), on = (progress: number) => plough.update(1 / 30, STILL, { progress, across: 0, speed: 10, length: 1000 });
    on(1);
    expect(on(430)).toBe(true);
    let more = 0;
    for (let i = 0; i < 10; i++) if (on(430)) more++;
    expect(more).toBe(3);
    expect(plough.left).toBe(STRETCHES - 4);
  });

  it('warns you before you are too fast', () => {
    const plough = new Plough(), at = (speed: number) => { plough.update(1 / 30, STILL, { progress: 1, across: 0, speed, length: 1000 }); return plough; };
    expect(at(FAST * 0.8).wobble).toBe(0);
    expect(at(FAST * 0.95).wobble).toBeGreaterThan(0.7);
    expect(at(FAST * 0.95).working).toBe(true);
    expect(at(FAST * 1.1).working).toBe(false);
  });

  it('can be done in full, with points for time, on the real way to school', () => {
    const errand = ERRANDS.find((e) => e.id === 'snow-day')!, map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    const way = wayThere(map.roads, errand)!, run = new ErrandRun(errand, way);
    expect(run.length).toBeGreaterThan(800);
    expect(run.length).toBeLessThan(1300);
    run.started = true;
    let at = 0, arrived = false;
    for (let t = 0; t < 400 && !arrived; t += 1 / 20) {
      const slow = run.length - at < 6;
      at = Math.min(run.length - 2, at + 9 / 20);
      arrived = run.update(1 / 20, { ...pointOn(way, at), speed: slow ? 0 : 9 }, STILL)?.kind === 'arrived';
    }
    expect(arrived).toBe(true);
    expect(run.care.left).toBe(STRETCHES);
    expect(run.score).toBe(LOAD_POINTS + MOST_QUICK);
  });

  it('is on a January morning in Pullman', () => {
    expect(snowyMorning(new Date('2030-07-01T00:00:00Z')).toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })).toBe('1/20/2030, 8:20:00 AM');
  });
});

describe('the cleared street', () => {
  it('is laid behind the blade with its bank on the right, and breaks where the blade was up', () => {
    const picture = new PloughPicture(() => 5), truck = new THREE.Object3D(), at = (picture.group.children[1] as THREE.Mesh).geometry.getAttribute('position');
    const go = (from: number, to: number, working: boolean) => { for (let z = from; z < to; z += 0.3) { truck.position.set(0, 5, z); picture.update(1 / 60, truck, 0, working); } };
    go(0, 30, true);
    const laid = picture.length;
    expect(laid).toBeGreaterThan(20);
    // Heading south, right is west (-x): the bank's top is out there, above the street.
    expect(at.getX(3)).toBeLessThan(-1.5);
    expect(at.getY(3)).toBeGreaterThan(5.2);
    go(30, 60, false);
    expect(picture.length).toBe(laid);
    go(60, 90, true);
    // Nothing's stretched over the gap: the two rows joining it are folded to a point each.
    for (const row of [laid, laid + 1]) for (let i = 1; i < 5; i++) expect(at.getZ(row * 5 + i)).toBe(at.getZ(row * 5));
    picture.reset();
    expect(picture.length).toBe(0);
  });
});
