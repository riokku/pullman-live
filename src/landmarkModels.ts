// Loaded only once the map is showing (see main.ts), so the model loader never delays the first view.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { BuildingLayer } from './buildings';
import type { MapBuilding } from './data';
import { LANDMARKS } from './landmarks';
import type { Terrain } from './terrain';

/**
 * Loads the landmark models and adds them to the buildings mesh, standing in for the blocks
 * `buildBuildings` left out. Joining them to that mesh keeps the town one draw call, and tapping
 * and highlighting a landmark work exactly as they do for any other building.
 */
export async function addLandmarks(layer: BuildingLayer, buildings: MapBuilding[], terrain: Terrain): Promise<void> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(LANDMARKS.map(async (landmark) => {
    const index = buildings.findIndex((b) => b.n === landmark.name);
    if (index < 0) return;
    const gltf = await loader.loadAsync(landmark.model);
    const model = gltf.scene;
    model.position.set(landmark.x, lowestGround(buildings[index].p, terrain), landmark.z);
    model.rotation.y = -THREE.MathUtils.degToRad(landmark.rotationDegrees);
    model.updateMatrixWorld(true);
    const { positions, colours } = flattenModel(model);
    appendTriangles(layer, index, positions, colours);
  }));
  layer.mesh.geometry.computeBoundsTree();
}

/** The lowest ground under a footprint's corners, so the model never floats on a slope. */
export function lowestGround(footprint: number[], terrain: Pick<Terrain, 'heightAt'>): number {
  let lowest = Infinity;
  for (let i = 0; i < footprint.length; i += 2) lowest = Math.min(lowest, terrain.heightAt(footprint[i], footprint[i + 1]));
  return lowest;
}

/** Every triangle of a placed model in map coordinates, coloured by its material. */
function flattenModel(root: THREE.Object3D): { positions: number[]; colours: number[] } {
  const positions: number[] = [];
  const colours: number[] = [];
  const v = new THREE.Vector3();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const colour = material.color ?? new THREE.Color('#ffffff');
    const count = geometry.index ? geometry.index.count : position.count;
    for (let i = 0; i < count; i++) {
      const vertex = geometry.index ? geometry.index.getX(i) : i;
      v.fromBufferAttribute(position, vertex).applyMatrix4(object.matrixWorld);
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  });
  return { positions, colours };
}

/** Adds triangles to the buildings mesh as building `index`'s shape. */
export function appendTriangles(layer: BuildingLayer, index: number, positions: ArrayLike<number>, colours: ArrayLike<number>): void {
  const old = layer.mesh.geometry;
  const oldPositions = old.getAttribute('position').array as Float32Array;
  const oldColours = old.getAttribute('color').array as Float32Array;
  const start = oldPositions.length / 9;
  const added = positions.length / 9;

  const newPositions = new Float32Array(oldPositions.length + positions.length);
  newPositions.set(oldPositions);
  newPositions.set(positions, oldPositions.length);
  const newColours = new Float32Array(oldColours.length + colours.length);
  newColours.set(oldColours);
  newColours.set(colours, oldColours.length);
  const owners = new Uint32Array(start + added);
  owners.set(layer.triangleOwner);
  owners.fill(index, start);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(newPositions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(newColours, 3));
  geometry.computeVertexNormals();
  layer.mesh.geometry = geometry;
  old.dispose();
  layer.triangleOwner = owners;
  layer.ranges[index] = { start, count: added };
}
