import { describe, expect, it } from 'vitest';
import { MOST_PUFFS, puffScale, Puffs, type PuffStart } from '../src/drive/puffs';

const puff = (over: Partial<PuffStart> = {}): PuffStart => ({ x: 0, y: 0, z: 0, vx: 4, vy: 0.5, vz: 0, size: 1, life: 1, colour: '#ffffff', ...over });

describe('puffs of smoke and dust', () => {
  it('swells, holds, then shrinks away to nothing', () => {
    expect(puffScale(0)).toBe(0);
    expect(puffScale(0.05)).toBeGreaterThan(0.3);
    expect(puffScale(0.05)).toBeLessThan(puffScale(0.2));
    expect(puffScale(0.5)).toBe(1);
    expect(puffScale(0.9)).toBeLessThan(0.5);
    expect(puffScale(1)).toBe(0);
  });

  it('drifts on, slows down and is gone after its life', () => {
    const puffs = new Puffs();
    puffs.add(puff());
    expect(puffs.count).toBe(1);
    for (let t = 0; t < 0.5; t += 1 / 60) puffs.update(1 / 60);
    expect(puffs.count).toBe(1);
    for (let t = 0; t < 0.6; t += 1 / 60) puffs.update(1 / 60);
    expect(puffs.count).toBe(0);
  });

  it('reuses the oldest puff once every one is in use', () => {
    const puffs = new Puffs();
    for (let i = 0; i < MOST_PUFFS + 25; i++) puffs.add(puff());
    expect(puffs.count).toBe(MOST_PUFFS);
    expect(puffs.mesh.count).toBe(MOST_PUFFS);
  });

  it('clears away when driving stops', () => {
    const puffs = new Puffs();
    for (let i = 0; i < 10; i++) puffs.add(puff());
    puffs.clear();
    expect(puffs.count).toBe(0);
  });

  it('sends the graphics card nothing when there are no puffs', () => {
    const puffs = new Puffs();
    expect(puffs.mesh.count).toBe(0);
    puffs.add(puff({ life: 0.2 }));
    puffs.add(puff({ life: 0.5 }));
    expect(puffs.mesh.count).toBe(2);
    for (let t = 0; t < 0.3; t += 1 / 60) puffs.update(1 / 60);
    expect(puffs.mesh.count).toBe(2); // (the second is still there, and stays in its place)
    for (let t = 0; t < 0.3; t += 1 / 60) puffs.update(1 / 60);
    expect(puffs.mesh.count).toBe(0);
  });
});
