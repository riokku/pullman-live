import * as THREE from 'three';

/** The bus modelled in Blender (`assets/buses/bus.blend`). */
export const BUS_MODEL_URL = 'models/buses/bus.glb';

/** Materials painted in the route's colour (named `bus_livery`); everything else keeps its own colour. */
const LIVERY = /_livery$/;

/**
 * The bus, split in two: the livery (painted in each route's colour on the
 * map) and the rest (windows, wheels, lamps, white roof band), coloured as
 * modelled. Both face north (-z), like the map's buses.
 */
export interface BusShape {
  livery: THREE.BufferGeometry;
  rest: THREE.BufferGeometry;
}

/** Downloads the bus model (with the model loader, after the map shows). */
export async function loadBusModel(): Promise<BusShape> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BUS_MODEL_URL);
  return busShape(gltf.scene);
}

/** The model's meshes as a `BusShape`. */
export function busShape(root: THREE.Object3D): BusShape {
  root.updateMatrixWorld(true);
  const livery: number[] = [];
  const rest: number[] = [];
  const restColours: number[] = [];
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const position = geometry.getAttribute('position');
    // Groups only say which material goes where when there are several.
    const groups = Array.isArray(mesh.material) && geometry.groups.length ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      const isLivery = LIVERY.test(material.name);
      for (let i = group.start; i < group.start + group.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        if (isLivery) livery.push(v.x, v.y, v.z);
        else {
          rest.push(v.x, v.y, v.z);
          restColours.push(material.color.r, material.color.g, material.color.b);
        }
      }
    }
  });
  const make = (positions: number[], colours?: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (colours) g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    // Modelled facing +z: turn it round to face north like the map's buses.
    g.rotateY(Math.PI);
    g.computeVertexNormals();
    return g;
  };
  return { livery: make(livery), rest: make(rest, restColours) };
}
