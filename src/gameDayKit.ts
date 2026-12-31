import * as THREE from 'three';
import { merged, painted } from './drive/scenery';
import { patchShader } from './shaderPatch';
import { paintByInstance } from './trafficCars';

/** What game day's people and things are made with: colours, painted parts and lettering. */

/** Crimson and gray, with a little cream. Plain lettering, no logos. */
export const CRIMSON = ['#a6192e', '#8c1527', '#bd2239'], GRAY = ['#7d8186', '#a3a7ab'], CREAM = '#f6ecd8';
/** What the letters say: a row each on their sheet. */
const WORDS = ['COUGS', 'GO COUGS!', 'PULLMAN', '27', '12', '8', '44', '61'];
/** The numbers start at this row, and there are this many. */
export const NUMBERS = 3;
export const NUMBER_ROWS = WORDS.length - NUMBERS;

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

/** Plain block letters, coloured by their instance, showing its `cell`th row of `WORDS`. */
let sheet: THREE.CanvasTexture | null = null;
export function lettering(): THREE.Material {
  if (!sheet) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64 * WORDS.length;
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    WORDS.forEach((word, i) => { pen.font = `900 ${/\d/.test(word) ? 62 : word.length > 7 ? 42 : 52}px Georgia, serif`; pen.fillText(word, 128, 64 * i + 34, 250); });
    sheet = new THREE.CanvasTexture(canvas);
    sheet.colorSpace = THREE.SRGBColorSpace;
  }
  const material = new THREE.MeshLambertMaterial({ map: sheet, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  patchShader(material, 'shirt-letters', (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(uv.x, 1.0 - (cell + 1.0 - uv.y) / ${WORDS.length.toFixed(1)});`);
  });
  return material;
}
