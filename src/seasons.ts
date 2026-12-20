import * as THREE from 'three';
import { patchShader } from './shaderPatch';
import { setBare } from './bareTrees';
import { WINTER_TINTS } from './bareBranches';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];

/** Shared with the buildings' shader, which puts snow on roofs. */
export const SNOW_UNIFORM = { value: 0 };

/**
 * The season in Pullman for a date. Leaves turn in late September and are
 * gone by late November; spring greens up in mid-March.
 */
export function seasonFor(date: Date): Season {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')!.value);
  const day = Number(parts.find((p) => p.type === 'day')!.value);
  const dayOfYear = month * 100 + day; // 0920 = 20 September
  if (dayOfYear >= 1121 || dayOfYear < 311) return 'winter';
  if (dayOfYear < 601) return 'spring';
  if (dayOfYear < 920) return 'summer';
  return 'fall';
}

const LEAVES: Record<Season, string[]> = {
  spring: ['#9ccf6a', '#a8d877', '#8fc460', '#b2dc80', '#f2c4d4', '#f7e1ea'],
  summer: ['#79a95b', '#8bb862', '#6e9e57', '#9cc06a', '#87ad5e'],
  fall: ['#e0a03a', '#d9712c', '#c4462e', '#e8c547', '#b8873a', '#9aa55a'],
  // Bare branches: tints round the trunk's own bark colour (see `bareBranches.ts`).
  winter: WINTER_TINTS,
};
const NEEDLES = ['#4f7f52', '#5a8a5a', '#476f4b', '#5d8f63'];
/** In the cold, pines and spruces go a deeper, cooler green (decision 0133). */
const WINTER_NEEDLES = ['#3c6650', '#446e5c', '#375c49', '#48755f'];

/** How the grass looks: a colour multiplier for green ground, and how much to grey it. */
const GROUND: Record<Season, { tint: [number, number, number]; grey: number; fields: string }> = {
  spring: { tint: [0.96, 1.07, 0.92], grey: 0, fields: '#a9c47a' },
  summer: { tint: [1.12, 1.02, 0.8], grey: 0.1, fields: '#d6c07f' },
  fall: { tint: [1.14, 0.97, 0.78], grey: 0.15, fields: '#c4b089' },
  winter: { tint: [1.04, 0.96, 0.88], grey: 0.4, fields: '#b3a993' },
};

/** The colour of the wheat fields and the countryside for the season (white under snow). */
export function fieldColour(season: Season, snow: boolean): string {
  return snow ? '#e9edf2' : GROUND[season].fields;
}

interface TreeMeshes {
  leafy: boolean;
  crowns: THREE.InstancedMesh;
  shades: number[];
  matrices: Float32Array;
  /** Its own colours for each season, in place of the usual leaves or needles. */
  colours?: Record<Season, string[]>;
}

/** Colours the trees, grass and countryside for the season, and can blanket the town in snow. */
export class Seasons {
  season: Season = 'summer';
  snow = false;
  /** Other things that change with the season, told each time it changes. */
  private readonly watchers: ((season: Season, snow: boolean) => void)[] = [];
  /** The ground's grass tint for the season, shared with the sports fields' grass. */
  readonly groundUniforms = { uTint: { value: new THREE.Vector3(1, 1, 1) }, uGrey: { value: 0 }, uSnow: SNOW_UNIFORM };

  constructor(
    private readonly trees: readonly TreeMeshes[],
    terrainMaterial: THREE.MeshLambertMaterial,
    private readonly countryside: THREE.MeshLambertMaterial,
  ) {
    const uniforms = this.groundUniforms;
    patchShader(terrainMaterial, 'seasons', (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTint;\nuniform float uGrey;\nuniform float uSnow;')
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  // Only plants change with the seasons: how green is this bit of ground?
  float plant = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 seasonal = mix(c * uTint, vec3(lum) * vec3(1.08, 1.0, 0.86), uGrey);
  c = mix(c, seasonal, plant);
  // Snow covers the ground (roads, and the water with its own ice, are drawn on top).
  vec3 snow = vec3(0.93, 0.95, 0.99) * (0.8 + 0.25 * lum);
  diffuseColor.rgb = mix(c, snow, uSnow);
}`);
    });
  }

  apply(season: Season, snow: boolean): void {
    this.season = season;
    this.snow = snow;
    SNOW_UNIFORM.value = snow ? 1 : 0;
    setBare(season === 'winter', snow);
    const ground = GROUND[season];
    this.groundUniforms.uTint.value.set(...ground.tint);
    this.groundUniforms.uGrey.value = ground.grey;
    this.countryside.color.set(fieldColour(season, snow));
    for (const kind of this.trees) {
      // Snow on bare branches lies along their tops (`bareTrees.ts`), not all over them.
      if (kind.leafy) this.paint(kind, kind.colours?.[season] ?? LEAVES[season], snow && season !== 'winter' ? 0.45 : 0);
      // Evergreen trees hold snow on their boughs (`snowyBoughs.ts`); evergreen bushes pale.
      else this.paint(kind, kind.colours?.[season] ?? (season === 'winter' ? WINTER_NEEDLES : NEEDLES), snow && kind.colours ? 0.35 : 0);
    }
    for (const watcher of this.watchers) watcher(season, snow);
  }

  /** Tells `watcher` the season now, and again each time it changes. */
  watch(watcher: (season: Season, snow: boolean) => void): void {
    this.watchers.push(watcher);
    watcher(this.season, this.snow);
  }

  private paint(trees: TreeMeshes, colours: string[], whiten: number): void {
    if (!trees.shades.length) return;
    const colour = new THREE.Color(), white = new THREE.Color('#f4f7fb');
    const m = new THREE.Matrix4();
    trees.shades.forEach((shade, i) => {
      // Mix the shade up so neighbouring trees turn different colours.
      const pick = Math.floor(((shade * 7.31) % 1) * colours.length);
      trees.crowns.setColorAt(i, colour.set(colours[pick]).lerp(white, whiten));
      trees.crowns.setMatrixAt(i, m.fromArray(trees.matrices, i * 16));
    });
    trees.crowns.instanceColor!.needsUpdate = true;
    trees.crowns.instanceMatrix.needsUpdate = true;
  }
}
