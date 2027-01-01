import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { balesOf, combineRound, CUT, Harvest, harvestFields, onRound, stubbleGeometry } from '../src/harvest';
import { Terrain, type TerrainNumbers } from '../src/terrain';
import { addTracedFields } from '../src/tracedFields';
import { cropFields, FALLOW, fallowFrom } from '../src/wheatFields';

const ring = [0, 0, 400, 0, 400, 200, 0, 200, 0, 0];
const flat = Terrain.of({ info: { minX: -50, minZ: -50, cols: 51, rows: 31, spacing: 10 } as TerrainNumbers['info'], every: 1, grid: new Float32Array(51 * 31).fill(3) });

describe("the combine's round", () => {
  const round = combineRound(ring);

  it('goes up and down the field, one width over each time, staying inside', () => {
    expect(round.rows.length).toBeGreaterThan(15);
    round.rows.forEach((row, i) => {
      for (const [x, z] of [[row.ax, row.az], [row.bx, row.bz]]) { expect(x).toBeGreaterThan(10); expect(x).toBeLessThan(390); expect(z).toBeGreaterThan(10); expect(z).toBeLessThan(190); }
      if (!i) return;
      const before = round.rows[i - 1];
      expect(Math.abs(row.az - before.az)).toBeCloseTo(CUT);
      expect(Math.sign(row.bx - row.ax)).toBe(-Math.sign(before.bx - before.ax));
      expect(row.from).toBeGreaterThan(before.from);
    });
  });

  it('can be followed along: at the start of a row it is at its start, going its way', () => {
    const row = round.rows[3], at = onRound(round, row.from + 1);
    expect(at.x).toBeCloseTo(row.ax + Math.sign(row.bx - row.ax));
    expect(at.z).toBeCloseTo(row.az);
    expect(Math.sin(at.heading)).toBeCloseTo(Math.sign(row.bx - row.ax));
  });

  it('keeps clear of whatever stands in the field', () => {
    const tree = (x: number, z: number) => Math.hypot(x - 150, z - 100) > 12;
    for (const { ax, az, bx, bz } of combineRound(ring, tree).rows) for (let t = 0; t <= 1; t += 0.01) expect(tree(ax + (bx - ax) * t, az + (bz - az) * t)).toBe(true);
  });

  it('leaves stubble that knows when it was cut', () => {
    const cut = stubbleGeometry(round, flat).getAttribute('cut');
    let first = Infinity, last = 0;
    for (let i = 0; i < cut.count; i++) { first = Math.min(first, cut.getX(i)); last = Math.max(last, cut.getX(i)); expect(Math.abs(cut.getY(i))).toBeLessThan(1.02); }
    expect(first).toBeCloseTo(round.rows[0].from, 0);
    expect(last).toBeLessThanOrEqual(round.long);
  });

  it('leaves bales in the field', () => {
    const bales = balesOf([round]);
    expect(bales.length).toBeGreaterThan(20);
    for (const { x, z } of bales) expect(x > 10 && x < 390 && z > 10 && z < 190).toBe(true);
  });
});

describe('the harvest', () => {
  const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
  addTracedFields(map);

  it('is in real fields that are never lying fallow, well apart', () => {
    const fields = harvestFields(map);
    expect(fields.length).toBeGreaterThan(2);
    for (const p of fields) expect(fallowFrom(cropFields(map).find(({ area }) => area.p === p)!.seed)).toBeGreaterThan(Math.max(...Object.values(FALLOW)));
  });

  it('has combines at work in summer, bales in fall, and neither in snow', () => {
    const harvest = new Harvest([ring], flat, () => true, false), combine = harvest.group.getObjectByName('combine')!;
    const look = () => [harvest.group.visible, harvest.bales.mesh.geometry.getAttribute('position').count > 9, harvest.spots.length];
    harvest.setSeason('summer', false);
    expect(look()).toEqual([true, false, 1]);
    harvest.update(0.1, new THREE.Vector3());
    const was = combine.position.clone();
    for (let i = 0; i < 20; i++) harvest.update(0.1, new THREE.Vector3());
    expect(combine.position.distanceTo(was)).toBeCloseTo(6, 0);
    expect(combine.position.y).toBe(3);
    // Away for the invasion game, and staying away when that turns the season to summer.
    harvest.away = true;
    harvest.setSeason('summer', false);
    expect(harvest.group.visible).toBe(false);
    harvest.away = false;
    expect(harvest.group.visible).toBe(true);
    harvest.setSeason('fall', false);
    expect(look()).toEqual([false, true, 0]);
    harvest.setSeason('fall', true);
    expect(look()).toEqual([false, false, 0]);
  });
});
