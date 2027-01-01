import * as THREE from 'three';
import { COUGAR_HEAD } from './cougarHead';
import { merged, painted } from './drive/scenery';
import { patchShader } from './shaderPatch';
import { paintByInstance } from './trafficCars';

/** What game day's people and things are made with: colours, painted parts and lettering. */

/** Crimson and gray, with a little cream. */
export const CRIMSON = ['#a6192e', '#8c1527', '#bd2239'], GRAY = ['#7d8186', '#a3a7ab'], CREAM = '#f6ecd8', WHITE = '#ffffff';
/** What the letters say: a row each on their sheet. */
const WORDS = ['COUGS', 'GO COUGS!', 'PULLMAN', 'the Cougar head', '27', '12', '8', '44', '61', 'COUGARS'];
/** The name across a team jersey, and the first of its big numbers, which come after the words: the same numbers as above, drawn to come out true on a chest. */
export const JERSEY_NAME = WORDS.length - 1, JERSEY = WORDS.length;
/** The row with WSU's Cougar head on it. */
export const LOGO = 3;
/** The numbers start at this row, and there are this many. */
export const NUMBERS = 4;
export const NUMBER_ROWS = JERSEY_NAME - NUMBERS, ROWS = WORDS.length + NUMBER_ROWS;

/** Marks which corners take their instance's colour. */
export function takes(shape: THREE.BufferGeometry, paint: boolean): THREE.BufferGeometry {
  return shape.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(paint ? 1 : 0), 1));
}

export function painter(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  paintByInstance(material);
  return material;
}

/** Collects painted parts: `own` keeps a colour, `dyed` takes the instance's. */
export class Parts {
  private readonly parts: THREE.BufferGeometry[] = [];
  own(shape: THREE.BufferGeometry, colour: string): this { this.parts.push(takes(painted(shape, colour), false)); return this; }
  dyed(shape: THREE.BufferGeometry, shade = '#ffffff'): this { this.parts.push(takes(painted(shape, shade), true)); return this; }
  done(): THREE.BufferGeometry { return merged(this.parts); }
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const tube = (top: number, bottom: number, h: number, sides: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z);

/** A shirt's front (metres). The Cougar head is drawn wide on its row, to come out true on this. */
export const CHEST = { wide: 0.28, high: 0.15 };
const STRETCH = (256 / 64) / (CHEST.wide / CHEST.high);

function drawCougar(pen: CanvasRenderingContext2D, x: number, y: number, high: number): void {
  const size = high / COUGAR_HEAD.height;
  pen.save();
  pen.translate(x, y); pen.scale(size * STRETCH, size); pen.translate(-COUGAR_HEAD.width / 2, -COUGAR_HEAD.height / 2);
  for (const outline of COUGAR_HEAD.outlines) pen.fill(new Path2D(outline));
  pen.restore();
}

/** A square patch facing +z for the Cougar head, for `lettering()`. */
export function logoPatch(size: number, across = 1, down = 1): THREE.BufferGeometry {
  const patch = new THREE.PlaneGeometry(size, size, across, down), uv = patch.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * (STRETCH / 4));
  return patch;
}

/** Puts the Cougar head (or the `cell`th row of the letters) on every one of `things`, moving with it. `patch` is where it goes on one of them. */
export function stampLogo(things: THREE.InstancedMesh, patch: THREE.BufferGeometry, colour: (i: number) => string, material = lettering(), cell: (i: number) => number = () => LOGO): THREE.InstancedMesh {
  patch.setAttribute('cell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: things.count }, (_, i) => cell(i)), 1));
  const marks = new THREE.InstancedMesh(patch, material, things.count), c = new THREE.Color();
  marks.instanceMatrix = things.instanceMatrix;
  for (let i = 0; i < things.count; i++) marks.setColorAt(i, c.set(colour(i)));
  marks.frustumCulled = things.frustumCulled;
  marks.raycast = () => {};
  marks.receiveShadow = things.receiveShadow;
  return marks;
}

/** Block letters and the Cougar head, coloured by their instance, showing its `cell`th row of `WORDS`. */
let sheet: THREE.CanvasTexture | null = null;
export function lettering(): THREE.Material {
  if (!sheet) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128 * ROWS;
    const pen = canvas.getContext('2d')!;
    pen.scale(2, 2);
    pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    WORDS.forEach((word, i) => {
      if (i === LOGO) { drawCougar(pen, 128, 64 * i + 32, 60); return; }
      pen.font = `900 ${/\d/.test(word) ? 62 : word.length > 7 ? 42 : 52}px Georgia, serif`; pen.fillText(word, 128, 64 * i + 34, 250);
    });
    for (let i = 0; i < NUMBER_ROWS; i++) {
      pen.save();
      pen.translate(128, 64 * (JERSEY + i) + 35); pen.scale(STRETCH, 1);
      pen.font = '900 76px Arial, Helvetica, sans-serif'; pen.fillText(WORDS[NUMBERS + i], 0, 0, 110);
      pen.restore();
    }
    sheet = new THREE.CanvasTexture(canvas);
    sheet.colorSpace = THREE.SRGBColorSpace;
  }
  const material = new THREE.MeshLambertMaterial({ map: sheet, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  patchShader(material, 'shirt-letters', (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(uv.x, 1.0 - (cell + 1.0 - uv.y) / ${ROWS.toFixed(1)});`);
  });
  return material;
}
