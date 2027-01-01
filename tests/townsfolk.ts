import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PEOPLE_URL, peopleFrom, type Person } from '../src/peopleKit';

/** The town's people, read from their file (or from `url`, the one in their winter clothes) as the map reads them. */
export async function readTownsfolk(url = PEOPLE_URL): Promise<Person[]> {
  const bytes = readFileSync(new URL(`../public/${url}`, import.meta.url));
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, '');
  return peopleFrom(file.scene);
}
