import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { markBoughs } from '../src/snowyBoughs';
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
