import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castStart, ConcreteSweep, paintedConcrete, weatheredStone } from '../src/paintedConcrete';
import { patchShader } from '../src/shaderPatch';
import { paintedFinish } from '../src/storybook';

/** A curb's cross-section at x along a street running east: foot at `street`, top at `top`, 0.25 m wide. */
const section = (x: number, street = 0, top = 0.15) => [[x, street - 0.02, 0], [x, top, 0], [x, top, 0.25], [x, top - 0.1, 0.25]];
const SINK = { front: 0.02, back: 0.05 };
const corners = (sweep: ConcreteSweep) => {
  const { geometry } = sweep.build(new THREE.MeshLambertMaterial(), 'curbs');
  const p = geometry.getAttribute('position'), c = geometry.getAttribute('aCast');
  expect(c.count).toBe(p.count);
  // Corner by corner round each triangle.
  return Array.from(geometry.getIndex()!.array, (i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), along: c.getX(i), round: c.getY(i), height: c.getZ(i) }));
};

describe('ConcreteSweep', () => {
  it('tells every corner how far along, how far below the top and how tall it is', () => {
    const sweep = new ConcreteSweep();
    sweep.add([section(0), section(4), section(10)], SINK, 0.3);
    const all = corners(sweep);
    expect(all.length).toBe(2 * 3 * 6);
    for (const v of all) {
      expect(v.along - castStart(0, 0)).toBeCloseTo(v.x, 4);
      if (v.z === 0) expect(v.round).toBeCloseTo(0.15 - v.y, 5);
      else expect(v.round).toBeCloseTo(-1 - (0.15 - v.y), 5);
    }
    expect(all[0].height).toBeCloseTo(0.15, 5);
  });

  it('starts again after a gap, somewhere else along the pattern', () => {
    const sweep = new ConcreteSweep();
    sweep.add([section(0), section(4), null, section(20), section(24)], SINK, 0.3);
    const after = corners(sweep).filter((v) => v.x === 20);
    expect(after.length).toBeGreaterThan(0);
    for (const v of after) expect(v.along).toBeCloseTo(castStart(20, 0), 3);
    expect(castStart(-900.5, -40)).toBeGreaterThanOrEqual(0);
  });

  it('closes the ends of a tall piece only, down to its foot and facing outward', () => {
    const low = new ConcreteSweep(), tall = new ConcreteSweep();
    low.add([section(0), section(4)], SINK, 0.3);
    tall.add([section(0, -0.8), section(4, -0.8)], SINK, 0.3);
    expect(corners(low).length).toBe(18);
    const all = corners(tall);
    const ends = all.filter((_, i) => [0, 1, 2].every((k) => all[i - (i % 3) + k].x === all[i].x));
    expect(all.length).toBe(30);
    expect(ends.length).toBe(12);
    expect(Math.min(...ends.filter((v) => v.z > 0).map((v) => v.y))).toBeCloseTo(-0.82, 5);
    // The top of the pattern stays at the top, all the way across.
    for (const v of ends) expect(v.round).toBeCloseTo(0.15 - v.y, 5);
    const facing = [0, 6].map((i) => {
      const [a, b, c] = ends.slice(i, i + 3).map((v) => new THREE.Vector3(v.x, v.y, v.z));
      return Math.sign(b.sub(a).cross(c.sub(a)).x);
    });
    expect(facing[0]).toBe(-facing[1]);
  });
});

/** The shader a material ends up with, from Three.js's own. */
function compiled(material: THREE.Material): { vertexShader: string; fragmentShader: string } {
  const { vertexShader, fragmentShader, uniforms } = THREE.ShaderLib.lambert;
  const shader = { vertexShader, fragmentShader, uniforms: { ...uniforms } };
  material.onBeforeCompile(shader as never, null as never);
  return shader;
}

describe('the painted concrete finish', () => {
  it('is painted under the snow and the brush strokes', () => {
    const material = new THREE.MeshLambertMaterial();
    paintedFinish(material);
    patchShader(material, 'snow', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n// SNOW'); });
    paintedConcrete(material, { length: 3, width: 0.25 });
    const { vertexShader, fragmentShader } = compiled(material);
    expect(vertexShader).toContain('vCast = aCast;');
    const joints = fragmentShader.indexOf('float toJoint'), snow = fragmentShader.indexOf('// SNOW'), strokes = fragmentShader.indexOf('float stroke ');
    expect(joints).toBeGreaterThan(0);
    expect(snow).toBeGreaterThan(joints);
    expect(strokes).toBeGreaterThan(snow);
  });

  it('gives lengths of different sizes, and stone, their own shaders', () => {
    const keys = [3, 3.6].map((length) => {
      const material = new THREE.MeshLambertMaterial();
      paintedConcrete(material, { length, width: 0.25 });
      return material.customProgramCacheKey();
    });
    const stone = new THREE.MeshLambertMaterial();
    weatheredStone(stone);
    expect(new Set([...keys, stone.customProgramCacheKey()]).size).toBe(3);
  });
});
