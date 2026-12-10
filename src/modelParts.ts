import * as THREE from 'three';

/**
 * One object from a Blender model file as two flat-shaded geometries: the
 * faces whose material name matches `painted` (painted by the map, so they
 * carry no colour of their own) and the rest, coloured by their materials.
 */
export function splitByMaterial(root: THREE.Object3D, painted: RegExp): { painted: THREE.BufferGeometry; rest: THREE.BufferGeometry } {
  root.updateMatrixWorld(true);
  // The object's own transform is part of its shape (the packed files keep their scale there); only
  // where it sits in the file is left out.
  const toRoot = root.parent ? new THREE.Matrix4().copy(root.parent.matrixWorld).invert() : new THREE.Matrix4();
  const paintedAt: number[] = [], restAt: number[] = [], restColours: number[] = [];
  const v = new THREE.Vector3(), m = new THREE.Matrix4();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    m.multiplyMatrices(toRoot, mesh.matrixWorld);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const position = geometry.getAttribute('position');
    // Groups only say which material goes where when there are several.
    const groups = Array.isArray(mesh.material) && geometry.groups.length ? geometry.groups : [{ start: 0, count: position.count, materialIndex: 0 }];
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      const isPainted = painted.test(material.name);
      for (let i = group.start; i < group.start + group.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(m);
        if (isPainted) paintedAt.push(v.x, v.y, v.z);
        else {
          restAt.push(v.x, v.y, v.z);
          restColours.push(material.color.r, material.color.g, material.color.b);
        }
      }
    }
  });
  const make = (positions: number[], colours?: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (colours) g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    return g;
  };
  return { painted: make(paintedAt), rest: make(restAt, restColours) };
}

/** Loads a Meshopt-packed model file (with the model loader, after the map shows). */
export async function loadModelFile(url: string): Promise<THREE.Group> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene;
}
