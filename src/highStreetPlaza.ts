import * as THREE from 'three';
import { PAVING_TILE, grid, lerp2, paintPlazaPaving } from './pinePlaza';
import { paintedFinish } from './storybook';
import { patchShader } from './shaderPatch';
import { SNOW_UNIFORM } from './seasons';

/**
 * The plaza at the end of High Street: the walk south from Main, between the shops just east of
 * Grand Avenue, to where High Street ends. The map has it as a little park of grass, but an aerial
 * photo taken in April 2025 shows it paved, in squares laid on the diagonal, with its trees
 * standing in the paving. See docs/decisions/0046-high-street-plaza.md.
 */

/** The plaza's outline (x east, z south): from under Main's south sidewalk to the parking lot by High Street, a little under each wall. */
export const PLAZA: readonly (readonly [number, number])[] = [
  [-360.1, 152.4],
  [-341.4, 154.0],
  [-342.0, 172.6],
  [-361.7, 171.2],
];
/** How far the plaza floats over the ground: under the sidewalk paving (0.015), so the sidewalk wins where they meet. */
const PLAZA_LIFT = 0.012;

/** The plaza's surface, following the ground, its paving squares turned on the diagonal. */
export function highStreetPlazaGeometry(groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const [nw, ne, se, sw] = PLAZA;
  const rows = Math.ceil(Math.max(sw[1] - nw[1], se[1] - ne[1]));
  const columns = 10;
  const points: [number, number][] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const left = lerp2(nw, sw, t), right = lerp2(ne, se, t);
    for (let c = 0; c <= columns; c++) points.push(lerp2(left, right, c / columns));
  }
  const diagonal = (x: number, z: number): [number, number] => [(x + z) / Math.SQRT2 / PAVING_TILE, (z - x) / Math.SQRT2 / PAVING_TILE];
  return grid(points, rows, columns, (x, z) => groundAt(x, z) + PLAZA_LIFT, diagonal);
}

/** The plaza, ready to add to the scene. */
export function buildHighStreetPlaza(groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  paintPlazaPaving(canvas.getContext('2d')!, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture });
  paintedFinish(material);
  patchShader(material, 'high-street-plaza-snow', (shader) => {
    shader.uniforms.uPlazaSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uPlazaSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uPlazaSnow * 0.7);');
  });
  const mesh = new THREE.Mesh(highStreetPlazaGeometry(groundAt), material);
  mesh.name = 'high-street-plaza';
  return mesh;
}
