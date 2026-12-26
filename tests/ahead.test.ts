import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeadStart } from '../src/ahead/headStart';
import type { Facts } from '../src/ahead/jobs';
import { handedOver, pack, unpack } from '../src/ahead/packing';
import { Waiting } from '../src/ahead/waiting';
import { measure } from '../src/bounds';
import { sortIntoBlocks } from '../src/buildingBlocks';
import { buildBuildings, joinShares } from '../src/buildings';
import { streetSides } from '../src/curbs';
import type { MapData } from '../src/data';
import type { MeasuredRoofs } from '../src/houseSurvey';
import { LongList } from '../src/longList';
import { Terrain } from '../src/terrain';

const read = <T>(name: string) => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), 'utf8')) as T;
const map = read<MapData>('map.json');
/** The part of town round Pioneer Hill, on level ground. */
const near = (p: readonly number[]) => Math.abs(p[0]) < 250 && Math.abs(p[1] - 700) < 250;
const town: MapData = { ...map, buildings: map.buildings.filter((b) => near(b.p)), roads: map.roads.filter((r) => near(r.p)), areas: map.areas.filter((a) => near(a.p)), places: map.places.filter((p) => near([p.x, p.z])) };
const cols = 200, info = { minX: -1000, minZ: -300, cols, rows: cols, spacing: 10, baseHeight: 0 };
const terrain = Terrain.of({ info: info as Facts['terrain']['info'], every: 1, grid: new Float32Array(cols * cols) });
const numbers = (geometry: THREE.BufferGeometry) => Object.fromEntries(Object.entries(geometry.attributes).map(([name, a]) => [name, a.array]));

const facts: Facts = {
  terrain: terrain.numbers, map: town, sides: streetSides(town), bulbs: [], tracedDriveways: [], streetTrees: [],
  houseRoofs: read<MeasuredRoofs>('house-roofs.json'), bulbOuts: [], transit: { routes: [], trips: [], shapes: {} },
};

describe('the helpers\' shares of the buildings', () => {
  it('come to the same as building them all at once', () => {
    const { buildings, roads, places } = town, share = (from: number, to: number) => buildBuildings(buildings, terrain, roads, places, [], { from, to });
    const whole = share(0, buildings.length), half = Math.floor(buildings.length / 2);
    const { mesh, ...next } = share(half, buildings.length), joined = joinShares(share(0, half), { ...next, geometry: mesh.geometry });
    expect(buildings.length).toBeGreaterThan(100);
    expect(numbers(joined.mesh.geometry)).toEqual(numbers(whole.mesh.geometry));
    expect(joined.triangleOwner).toEqual(whole.triangleOwner);
    expect(joined.ranges).toEqual(whole.ranges);
    expect(joined.trims).toEqual(whole.trims);
    expect(joined.frontDoors.map(({ x, z, floor }) => [x, z, floor])).toEqual(whole.frontDoors.map(({ x, z, floor }) => [x, z, floor]));
  });
});

describe('handing shapes over', () => {
  const box = () => new THREE.BoxGeometry(2, 3, 4).translate(5, 6, 7);

  it('gives the same shape back', () => {
    const was = box(), is = unpack(pack(box()));
    expect(numbers(is)).toEqual(numbers(was));
    expect(is.index!.array).toEqual(was.index!.array);
    expect(is.groups).toEqual(was.groups);
  });

  it('works out the same ball round a shape as three.js', () => {
    const one = box(), other = box();
    one.computeBoundingSphere();
    measure(other);
    expect(other.boundingSphere!.center).toEqual(one.boundingSphere!.center);
    expect(other.boundingSphere!.radius).toBe(one.boundingSphere!.radius);
  });

  it('finds everything that needn\'t be copied, once', () => {
    const list = new Float32Array(3), file = new ArrayBuffer(4);
    expect(handedOver({ a: [{ list }, { again: new Uint8Array(list.buffer) }], file, words: 'x', none: null })).toEqual([list.buffer, file]);
  });

  it('sorts buildings into blocks whichever order their triangles are in', () => {
    const at = (x: number) => [x, 0, 0, x + 1, 2, 0, x, 0, 3], geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...at(0), ...at(600), ...at(5)], 3));
    geometry.setIndex([6, 7, 8, 3, 4, 5, 0, 1, 2]);
    expect(sortIntoBlocks(geometry, new Uint32Array([0, 1, 0]))).toEqual([
      { corners: new Uint32Array([6, 7, 8, 0, 1, 2]), low: [0, 0, 0], high: [6, 2, 3] },
      { corners: new Uint32Array([3, 4, 5]), low: [600, 0, 0], high: [601, 2, 3] },
    ]);
  });
});

describe('a long list', () => {
  it('gives back everything put in, in order, and is empty again', () => {
    const list = new LongList(Uint32Array), many = Array.from({ length: 600_000 }, (_, i) => i);
    list.add(7);
    list.addAll(many);
    expect(list.length).toBe(600_001);
    const all = list.take();
    expect(all).toHaveLength(600_001);
    expect(all[0]).toBe(7);
    expect(all.subarray(1).every((value, i) => value === i)).toBe(true);
    expect(list.length).toBe(0);
    list.add(3);
    expect(list.take()).toEqual(new Uint32Array([3]));
  });
});

describe('waiting for things', () => {
  it('hands them over whether they came before or after, and keeps the first', async () => {
    const waiting = new Waiting<{ early: number; late: number }>();
    waiting.put('early', 1);
    waiting.put('early', 2);
    const late = waiting.get('late');
    waiting.put('late', 3);
    expect([await waiting.get('early'), await late]).toEqual([1, 3]);
  });

  it('says so when they won\'t be coming, but keeps what came', async () => {
    const waiting = new Waiting<{ here: number; not: number; nor: number }>();
    waiting.put('here', 1);
    const not = waiting.get('not');
    waiting.giveUp(new Error('no more'));
    await expect(not).rejects.toThrow('no more');
    await expect(waiting.get('nor')).rejects.toThrow('no more');
    expect(await waiting.get('here')).toBe(1);
  });
});

describe('a head start', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  const plants = { trees: [], bushes: [], posts: [] };
  const everything = async (ahead: HeadStart) => {
    ahead.pass('plants', plants, ['approaches', 'ground']);
    ahead.pass('files', null, ['approaches']);
    const [homes, approaches, buildings, streets] = await Promise.all([ahead.get('homes'), ahead.get('approaches'), ahead.get('buildings'), ahead.get('streets')]);
    expect(homes.frontDoors.length).toBeGreaterThan(50);
    expect(homes.trims.length).toBeGreaterThan(50);
    expect(approaches.walks.length).toBeGreaterThan(20);
    expect(buildings.ranges).toHaveLength(town.buildings.length);
    expect(buildings.blocks.reduce((sum, b) => sum + b.corners.length, 0)).toBe(buildings.owners.length * 3);
    expect(unpack(streets.asphalt).getAttribute('position').count).toBeGreaterThan(1000);
  };

  it('is done by the page in a browser without helpers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('Worker', undefined);
    const ahead = new HeadStart();
    ahead.begin(facts);
    await everything(ahead);
  });

  it('lets each helper go only when its own job is done', async () => {
    const helpers: (EventTarget & { gone: boolean })[] = [];
    vi.stubGlobal('Worker', class extends EventTarget {
      gone = false;
      constructor() { super(); helpers.push(this); }
      postMessage() {}
      terminate() { this.gone = true; }
    });
    const say = (helper: number, data: unknown) => helpers[helper].dispatchEvent(new MessageEvent('message', { data }));
    const ahead = new HeadStart();
    ahead.begin(facts);
    say(0, { finished: 'buildings' });
    expect(helpers.map((helper) => helper.gone)).toEqual([true, false, false]);
    say(1, { name: 'approaches', result: 'the walks' });
    say(1, { finished: 'approaches' });
    say(2, { finished: 'ground' });
    expect(helpers.map((helper) => helper.gone)).toEqual([true, true, true]);
    expect(await ahead.get('approaches')).toBe('the walks');
  });

  it('is done by the page if a helper fails part way', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const helpers: EventTarget[] = [];
    vi.stubGlobal('Worker', class extends EventTarget {
      constructor() { super(); helpers.push(this); }
      postMessage() {}
      terminate() {}
    });
    const ahead = new HeadStart();
    ahead.begin(facts);
    helpers[1].dispatchEvent(new MessageEvent('message', { data: { failed: 'out of memory' } }));
    await everything(ahead);
  });
});
