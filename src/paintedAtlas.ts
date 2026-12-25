import * as THREE from 'three';
import { NIGHT_UNIFORM } from './dayNight';
import { patchShader } from './shaderPatch';
import { SWATCH_BASE, SWATCHES, swatchShader } from './paintedSheet';
import { TILE_METRES } from './houseKit';
import { ROOF_TILE_PARS } from './roofTiles';
import { FOUNDATION_MARK, FOUNDATION_PARS } from './foundations';
import { FLAT_ROOF_MARK, FLAT_ROOF_PARS } from './flatRoofs';

/**
 * Hand-painted landmarks (decision 0010, step 3).
 *
 * The town's buildings are one mesh with one material, so they draw in one go on phones. A painted
 * landmark keeps that: its picture is copied into one shared "painted atlas" (each picture a band,
 * one under the other), and its corners are marked `painted` with where they fall in that atlas.
 * Every other building is unmarked and draws in its flat colour exactly as before.
 */

/**
 * How a vertex is marked in the `painted` attribute: on a hand-painted surface, or on a lamp. Else 0.
 * Surfaces painted with a tile of the shared sheet are marked from SWATCH_BASE up (paintedSheet.ts),
 * the blocks' flat roofs FLAT_ROOF_MARK (flatRoofs.ts), and the houses' masonry bases from
 * FOUNDATION_MARK up (foundations.ts).
 */
export const PAINTED = 1;
export const LAMP = 2;

/** Pictures are stored this wide in the atlas (they are drawn 1024 wide in Blender). */
export const ATLAS_WIDTH = 1024;
/** No taller than this, the size every phone can hold; past it, every band shrinks to fit. */
export const ATLAS_MAX_HEIGHT = 4096;

/** Where one picture sits in the atlas, as fractions of the atlas height (0 is the top). */
export interface AtlasBand {
  top: number;
  height: number;
}

/**
 * Stacks pictures one under the other, each scaled to the atlas width. Returns the atlas height in
 * pixels and each picture's band. Identical sources should be passed once and their band shared.
 */
export function stackBands(sizes: readonly { width: number; height: number }[]): { height: number; bands: AtlasBand[] } {
  const scaled = sizes.map((s) => (s.height * ATLAS_WIDTH) / s.width);
  const total = scaled.reduce((sum, h) => sum + h, 0);
  const shrink = Math.min(1, ATLAS_MAX_HEIGHT / Math.max(total, 1));
  const heights = scaled.map((h) => Math.max(1, Math.floor(h * shrink)));
  const height = Math.max(1, heights.reduce((sum, h) => sum + h, 0));
  let at = 0;
  const bands = heights.map((h) => {
    const band = { top: at / height, height: h / height };
    at += h;
    return band;
  });
  return { height, bands };
}

/** A model's own texture position (glTF: v = 0 at the top of its picture) in the atlas. */
export function atlasUv(u: number, v: number, band: AtlasBand): [number, number] {
  return [u, band.top + v * band.height];
}

/** Draws the pictures into one atlas texture, in the bands `stackBands` gave them. */
export function paintAtlas(pictures: readonly CanvasImageSource[], height: number, bands: readonly AtlasBand[]): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  pictures.forEach((picture, i) => context.drawImage(picture, 0, bands[i].top * height, ATLAS_WIDTH, bands[i].height * height));
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.flipY = false; // Like glTF: the top row of the picture is v = 0.
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  atlas.needsUpdate = true;
  return atlas;
}

/** The mark of the houses' roofs, which are drawn as tiles (see roofTiles.ts) rather than read from the sheet. */
const ROOF_MARK = SWATCH_BASE + SWATCHES.indexOf('shingle');

/**
 * Lets the buildings' material show painted pictures: where a corner is marked PAINTED, the
 * atlas picture replaces its flat colour, and where it is marked with a tile of the shared sheet,
 * that tile repeats over its colour. Unmarked buildings never read either.
 * After dark the painted glass (teal-blue in the pictures, or the sheet's glass tile) glows a
 * warm amber, and corners marked LAMP (light bulbs, lanterns, lit signs) glow brightly: warm, or in
 * their own colour where it is a strong one.
 */
export function showPaintedSurfaces(material: THREE.Material, atlas: THREE.Texture, sheet: THREE.Texture): void {
  const uniform = { value: atlas };
  const sheetUniform = { value: sheet };
  patchShader(material, 'painted-atlas', (shader) => {
    shader.uniforms.uPaintedAtlas = uniform;
    shader.uniforms.uPaintedSheet = sheetUniform;
    shader.uniforms.uPaintedNight = NIGHT_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float painted;\nattribute vec2 paintedUv;\nvarying float vPainted;\nvarying vec2 vPaintedUv;\nvarying vec2 vFoot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPainted = painted;
vPaintedUv = paintedUv;
// For the houses' bases: how far along the wall this is, and the height of the wall's top.
vFoot = vec2(position.x * normal.z - position.z * normal.x, position.y + paintedUv.x);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uPaintedAtlas;\nuniform sampler2D uPaintedSheet;\nuniform float uPaintedNight;\nvarying float vPainted;\nvarying vec2 vPaintedUv;\nvarying vec2 vFoot;\nfloat paintedGlass = 0.0;\nfloat paintedLamp = 0.0;\nvec3 picture = vec3(1.0);' + ROOF_TILE_PARS + FOUNDATION_PARS + FLAT_ROOF_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (abs(vPainted - ${ROOF_MARK.toFixed(1)}) < 0.5) {
  picture = roofTiles(vPaintedUv * ${TILE_METRES.shingle[0].toFixed(1)}, diffuseColor.rgb);
  diffuseColor.rgb *= picture;
} else if (vPainted > ${(FOUNDATION_MARK - 0.5).toFixed(1)}) {
  diffuseColor.rgb = foundationWall(floor(vPainted - ${FOUNDATION_MARK.toFixed(1)} + 0.5), vFoot.x, vPaintedUv.x, vPaintedUv.y, vFoot.y, diffuseColor.rgb);
} else if (vPainted > ${(FLAT_ROOF_MARK - 0.5).toFixed(1)}) {
  diffuseColor.rgb *= flatRoof(vPaintedUv);
} else if (vPainted > ${(SWATCH_BASE - 0.5).toFixed(1)}) {${swatchShader()}
} else if (vPainted > ${((PAINTED + LAMP) / 2).toFixed(1)}) {
  paintedLamp = 1.0;
} else if (vPainted > ${(PAINTED / 2).toFixed(1)}) {
  picture = texture2D(uPaintedAtlas, vPaintedUv).rgb;
  diffuseColor.rgb *= picture;
  // Glass is painted teal-blue: much more blue and green than red, and not bright.
  paintedGlass = step(picture.r * 1.3, picture.b) * step(picture.r * 1.15, picture.g) * step(max(picture.g, picture.b), 0.8);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
// Warm light from inside, a little uneven, like lamplight behind the panes.
totalEmissiveRadiance += paintedGlass * uPaintedNight * vec3(1.0, 0.5, 0.14) * (0.5 + 0.75 * picture.g);
// Bulbs and lanterns: bright and warm. A strongly coloured lit sign (red, blue) glows in its own colour.
float lampTop = max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.001));
float lampSaturation = (lampTop - min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b)) / lampTop;
totalEmissiveRadiance += paintedLamp * uPaintedNight * mix(vec3(1.0, 0.8, 0.45), diffuseColor.rgb / lampTop, lampSaturation * lampSaturation) * 1.3;`);
  });
}
