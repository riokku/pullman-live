import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { SNOW_UNIFORM } from '../src/seasons';
import { markBoughs, snowyBushes } from '../src/snowyBoughs';
import { paintedFinish } from '../src/storybook';
import { TREE_MODELS_URL, treeShapes } from '../src/treeModels';
import { standInShape } from '../src/trees';

async function evergreenCrowns(): Promise<[string, THREE.BufferGeometry][]> {
  const bytes = readFileSync(`public/${TREE_MODELS_URL}`);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const models = treeShapes(gltf.scene);
  const crowns: [string, THREE.BufferGeometry][] = [];
  for (const kind of ['spruce', 'pine'] as const) {
    for (const detail of ['near', 'far'] as const) crowns.push([`${kind} ${detail}`, models[detail][kind]!.crown.clone()]);
    crowns.push([`${kind} stand-in`, standInShape(kind).crown.clone()]);
  }
  return crowns;
}

describe('snow on the evergreens', () => {
  it('marks how far out along its tier each part of a crown sits, from the trunk to the tips', async () => {
    for (const [name, crown] of await evergreenCrowns()) {
      const out = Array.from(markBoughs(crown).getAttribute('boughOut').array);
      expect(out.length, name).toBe(crown.getAttribute('position').count);
      expect(Math.min(...out), name).toBeGreaterThanOrEqual(0);
      expect(Math.max(...out), name).toBeCloseTo(1);
      // Some of each crown is well in from its tips, where the snow lies thickest.
      expect(out.filter((v) => v < 0.45).length, name).toBeGreaterThan(0);
    }
  });

  it('marks a crown once, however often it is drawn', async () => {
    const [[, crown]] = await evergreenCrowns();
    const first = markBoughs(crown).getAttribute('boughOut');
    expect(markBoughs(crown).getAttribute('boughOut')).toBe(first);
  });
});

describe('snow on the evergreen bushes', () => {
  it('uses the painted finish\'s noise, so its code comes after it, and only shows while it snows', () => {
    const material = new THREE.MeshLambertMaterial();
    paintedFinish(material);
    snowyBushes(material);
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader, fragmentShader };
    material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    const code = shader.fragmentShader, snow = code.indexOf('if (uBushSnow > 0.5)');
    expect(snow).toBeGreaterThan(0);
    expect(code.search(/float storyNoise\(/)).toBeGreaterThan(-1);
    expect(code.search(/float storyNoise\(/)).toBeLessThan(snow);
    expect(code.search(/varying vec3 vStoryWorld/)).toBeLessThan(snow);
    expect(shader.uniforms.uBushSnow).toBe(SNOW_UNIFORM);
  });
});
