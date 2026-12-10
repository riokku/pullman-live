import * as THREE from 'three';

/** The people modelled in Blender (`assets/people/people.blend`): five walkers, each its own object. */
export const PEOPLE_MODEL_URL = 'models/people/people.glb';

/** Model parts whose material name ends like this take each walker's own colour (their top). */
const SHIRT = /_shirt$/;

let download: Promise<THREE.BufferGeometry[]> | null = null;

/** Downloads the people (once, however often it's asked), one geometry each, ready for `AmbientLife.dressPeople`. */
export function loadPeopleLooks(): Promise<THREE.BufferGeometry[]> {
  download ??= downloadPeople();
  return download;
}

async function downloadPeople(): Promise<THREE.BufferGeometry[]> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(PEOPLE_MODEL_URL);
  return peopleLooks(gltf.scene);
}

/**
 * Each person in the file as one look: their top marked to take each walker's colour
 * (`paint` 1, drawn white) and everything else in the model's own colours (`paint` 0).
 * Each stands at the origin, feet on the ground, facing +z like the map's walkers.
 */
export function peopleLooks(root: THREE.Object3D): THREE.BufferGeometry[] {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  return root.children.map((person) => personLook(person, toRoot)).filter((look) => look.getAttribute('position').count > 0);
}

function personLook(person: THREE.Object3D, toRoot: THREE.Matrix4): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const paint: number[] = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const white = new THREE.Color('#ffffff');
  person.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
    const painted = SHIRT.test(material.name);
    const colour = painted ? white : material.color ?? white;
    const geometry = object.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const count = geometry.index ? geometry.index.count : position.count;
    // The packed file keeps each person's size and place on their node: that's part of the shape.
    m.multiplyMatrices(toRoot, object.matrixWorld);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
      paint.push(painted ? 1 : 0);
    }
  });
  const look = new THREE.BufferGeometry();
  look.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  look.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  look.setAttribute('paint', new THREE.Float32BufferAttribute(paint, 1));
  look.computeVertexNormals();
  look.computeBoundingBox();
  return look;
}
