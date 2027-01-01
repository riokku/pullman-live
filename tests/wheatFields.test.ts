import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MapArea, MapData } from '../src/data';
import { fieldColour } from '../src/seasons';
import { addTracedFields } from '../src/tracedFields';
import type { Terrain } from '../src/terrain';
import { BARE_IN_WINTER, CANOLA_BLOOM, cropFields, FALLOW, fallowFrom, isCanola, isCropField, paintWheat, ringArea, setWheatSeason, steepness, WHEAT_FALLOW, WHEAT_SHOOTS, WHEAT_SNOW, wheatFieldGeometry, wheatShaderCode } from '../src/wheatFields';

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];

function compiled(material: THREE.Material): Shader {
  const lambert = THREE.ShaderLib.lambert;
  const shader = { uniforms: THREE.UniformsUtils.clone(lambert.uniforms), vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

/** Ground sloping up to the east, 1 m in 10, on a grid 2 m apart. */
const slope = { step: 2, minX: -500, minZ: -500, heightAt: (x: number) => 100 + x * 0.1 } as unknown as Terrain;
const rectangle = (x0: number, z0: number, x1: number, z1: number) => [x0, z0, x1, z0, x1, z1, x0, z1, x0, z0];
const farm = (p: number[], f?: 'y' | 'o'): MapArea => ({ k: 'farm', p, ...(f && { f }) }) as MapArea;

describe('which farms are wheat fields', () => {
  it('is the crop fields, not farmyards or orchards', () => {
    expect(isCropField(farm(rectangle(0, 0, 10, 10)))).toBe(true);
    expect(isCropField(farm(rectangle(0, 0, 10, 10), 'y'))).toBe(false);
    expect(isCropField(farm(rectangle(0, 0, 10, 10), 'o'))).toBe(false);
    expect(isCropField({ k: 'grass', p: rectangle(0, 0, 10, 10) } as MapArea)).toBe(false);
  });

  it('measures a field', () => {
    expect(ringArea(rectangle(0, 0, 40, 25))).toBe(1000);
  });
});

describe('wheat field surface', () => {
  const big = farm(rectangle(0, 0, 100, 40)), small = farm(rectangle(20, 10, 40, 30)), yard = farm(rectangle(200, 0, 220, 20), 'y');
  const geometry = wheatFieldGeometry({ areas: [small, big, yard] }, slope);
  const pos = geometry.getAttribute('position'), field = geometry.getAttribute('wheatField');

  it('lays only the crop fields, just above the ground', () => {
    for (let i = 0; i < pos.count; i++) {
      expect(pos.getX(i)).toBeLessThanOrEqual(100);
      const above = pos.getY(i) - slope.heightAt(pos.getX(i), pos.getZ(i));
      expect(above).toBeGreaterThan(0.015);
      expect(above).toBeLessThan(0.025);
    }
  });

  it('puts a smaller field above a bigger one where they overlap', () => {
    // Corners inside the small field, from each: the small one's are the higher.
    let bigLift = 0, smallLift = 0;
    for (let i = 0; i < pos.count; i++) {
      const lift = pos.getY(i) - slope.heightAt(pos.getX(i), pos.getZ(i));
      if (field.getX(i) === field.getX(0)) bigLift = lift;
      else smallLift = lift;
    }
    expect(smallLift).toBeGreaterThan(bigLift);
  });

  it('gives each field a whole number, the way its passes run (its long side) and the steepness', () => {
    for (let i = 0; i < field.count; i++) {
      expect(Number.isInteger(field.getX(i))).toBe(true);
      expect(field.getX(i)).toBeLessThan(1000);
      if (field.getX(i) === field.getX(0)) expect(Math.abs(field.getY(i))).toBeCloseTo(1); // the big field runs east–west
      expect(field.getW(i)).toBeCloseTo(0.1);
    }
  });

  it('faces up (or, for a sliver where an edge meets a grid line, has no area at all)', () => {
    const index = geometry.getIndex()!;
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      const ux = pos.getX(b) - pos.getX(a), uz = pos.getZ(b) - pos.getZ(a);
      const vx = pos.getX(c) - pos.getX(a), vz = pos.getZ(c) - pos.getZ(a);
      expect(uz * vx - ux * vz).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('steepness', () => {
  it('is the rise per metre', () => {
    expect(steepness(slope, 0, 0)).toBeCloseTo(0.1);
    expect(steepness({ heightAt: () => 5 }, 0, 0)).toBe(0);
  });
});

describe('the seasons', () => {
  it('leaves more fields fallow after harvest, and none showing under snow', () => {
    expect(FALLOW.fall).toBeGreaterThan(FALLOW.summer);
    setWheatSeason('fall', false);
    expect(WHEAT_FALLOW.value).toBe(FALLOW.fall);
    setWheatSeason('winter', true);
    expect(WHEAT_FALLOW.value).toBe(0);
    setWheatSeason('summer', false);
  });

  it('has the winter wheat up in winter only, in some of the tilled fields but not all', () => {
    setWheatSeason('winter', false);
    expect([WHEAT_SHOOTS.value, WHEAT_SNOW.value]).toEqual([1, 0]);
    setWheatSeason('winter', true);
    expect([WHEAT_SHOOTS.value, WHEAT_SNOW.value]).toEqual([1, 1]);
    setWheatSeason('summer', false);
    expect([WHEAT_SHOOTS.value, WHEAT_SNOW.value]).toEqual([0, 0]);
    const turns = Array.from({ length: 1000 }, (_, seed) => fallowFrom(seed));
    const sown = turns.filter((t) => t >= BARE_IN_WINTER && t <= FALLOW.winter).length, bare = turns.filter((t) => t < BARE_IN_WINTER).length;
    expect(sown).toBeGreaterThan(300);
    expect(bare).toBeGreaterThan(80);
    expect(1000 - sown - bare).toBeGreaterThan(300);
  });

  it('colours the fields like the countryside: green, gold, stubble, grey-brown, white under snow', () => {
    expect(fieldColour('spring', false)).not.toBe(fieldColour('summer', false));
    expect(fieldColour('winter', true)).toBe('#e9edf2');
  });
});

describe('wheat shader', () => {
  it('paints the fields from their own numbers, and the countryside from fields of its own', () => {
    for (const where of ['fields', 'countryside'] as const) {
      const material = new THREE.MeshLambertMaterial();
      paintWheat(material, where);
      const shader = compiled(material);
      expect(shader.uniforms.uWheatFallow).toBe(WHEAT_FALLOW);
      expect(shader.fragmentShader).toContain('wheatPaint(diffuseColor.rgb');
      expect(shader.vertexShader.includes('attribute vec4 wheatField')).toBe(where === 'fields');
    }
    expect(wheatShaderCode()).toContain('float wheatStrip(float s)');
  });
});

describe('canola', () => {
  it('is in flower in spring, and not under snow', () => {
    for (const season of ['summer', 'fall', 'winter', 'spring'] as const) {
      setWheatSeason(season, false);
      expect(CANOLA_BLOOM.value).toBe(season === 'spring' ? 1 : 0);
    }
    setWheatSeason('spring', true);
    expect(CANOLA_BLOOM.value).toBe(0);
    setWheatSeason('summer', false);
  });

  it('is about one field in nine, never one lying fallow', () => {
    const numbers = Array.from({ length: 1000 }, (_, i) => i), canola = numbers.filter(isCanola);
    expect(canola.length).toBeGreaterThan(80);
    expect(canola.length).toBeLessThan(150);
    expect(canola.every((seed) => fallowFrom(seed) > FALLOW.spring)).toBe(true);
  });

  it('has some round the town itself', () => {
    const map = JSON.parse(readFileSync('public/data/map.json', 'utf8')) as MapData;
    addTracedFields(map);
    expect(cropFields(map).filter(({ seed }) => isCanola(seed)).length).toBeGreaterThan(2);
  });
});
