import * as THREE from 'three';
import { patchShader } from './shaderPatch';
import { setBare } from './bareTrees';
import { WINTER_TINTS } from './bareBranches';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];

/** About how far apart the trails of prints in the snow are (m). */
const TRACK_APART = 26;

/** Shared with the buildings' shader, which puts snow on roofs. */
export const SNOW_UNIFORM = { value: 0 };
/** 1 in winter, 0 otherwise: the streets are salted and gritted all winter, snow or not. */
export const WINTER_UNIFORM = { value: 0 };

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
/** The colour a leafy tree with this `shade` (0 to 1) is in a season. */
export function leafColour(season: Season, shade: number): string { return pickFor(LEAVES[season], shade); }

/** Mixes the shade up so neighbouring trees turn different colours. */
function pickFor(colours: string[], shade: number): string { return colours[Math.floor(((shade * 7.31) % 1) * colours.length)]; }
const NEEDLES = ['#4f7f52', '#5a8a5a', '#476f4b', '#5d8f63'];
/** In the cold, pines and spruces go a deeper, cooler green (decision 0133). */
const WINTER_NEEDLES = ['#3c6650', '#446e5c', '#375c49', '#48755f'];

/** How the grass looks: a colour multiplier for green ground, and how much to grey it. */
const GROUND: Record<Season, { tint: [number, number, number]; grey: number; fields: string }> = {
  spring: { tint: [0.96, 1.07, 0.92], grey: 0, fields: '#a9c47a' },
  summer: { tint: [1.12, 1.02, 0.8], grey: 0.1, fields: '#d6c07f' },
  fall: { tint: [1.14, 0.97, 0.78], grey: 0.15, fields: '#c4b089' },
  // Winter's straw and olive are painted with the grass (`paintedGrass.ts`): this only dulls what green is left.
  winter: { tint: [1.0, 0.97, 0.9], grey: 0.2, fields: '#b3a993' },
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
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vSnowWorld;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSnowWorld = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform vec3 uTint;
uniform float uGrey;
uniform float uSnow;
varying vec2 vSnowWorld;
float snowHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), f.x),
             mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb;
  // Only plants change with the seasons: how green is this bit of ground?
  float plant = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 seasonal = mix(c * uTint, vec3(lum) * vec3(1.08, 1.0, 0.86), uGrey);
  c = mix(c, seasonal, plant);
  // Snow covers the ground (roads, and the water with its own ice, are drawn on top).
  if (uSnow > 0.5) {
    vec2 p = vSnowWorld;
    float spread = length(fwidth(p));
    // Soft drifts, tens of metres across: brighter on their backs, bluer in the dips between.
    float drift = snowNoise(p * 0.025) * 0.6 + snowNoise(p * 0.09 + 7.0) * 0.4;
    vec3 snow = mix(vec3(0.76, 0.83, 0.97), vec3(0.98, 0.98, 1.0), smoothstep(0.25, 0.7, drift));
    // Wind-swept ripples, laid by Pullman's south-west wind, close up.
    vec2 q = vec2(dot(p, vec2(0.71, 0.71)) * 0.35, dot(p, vec2(-0.71, 0.71)) * 1.6);
    snow *= 1.0 + (snowNoise(q) - 0.5) * 0.07 * (1.0 - smoothstep(0.3, 1.5, spread));
    // A hint of the ground beneath, and tiny sparkles right by the camera.
    snow *= 0.92 + 0.1 * lum;
    vec2 cell = floor(p / 0.3);
    vec2 spot = vec2(snowHash(cell + 3.0), snowHash(cell + 11.0)) * 0.8 + 0.1;
    float speck = 1.0 - smoothstep(0.03, 0.07, length(fract(p / 0.3) - spot));
    float glint = step(0.9, snowHash(cell + 19.0)) * speck * (1.0 - smoothstep(0.004, 0.02, spread));
    snow = mix(snow, vec3(1.15), glint * 0.8);
    // Tips of grass showing through where the wind has thinned it: a little on the lawns, more on the
    // open slopes, where clumps of tall grass stand clear of it too (strawClumps.ts, decision 0300).
    float wild = 0.0;
#ifdef WILD_GRASS
    wild = wildShown;
#endif
    // (Dried wild grass is tan, not green, but it's grass all the same.)
    float grassy = max(plant, wild);
    float thin = snowNoise(p * 0.045 + 31.0) * 0.6 + snowNoise(p * 0.16 + 5.0) * 0.4;
    thin = smoothstep(mix(0.6, 0.3, wild), mix(0.76, 0.6, wild), thin) * grassy;
    if (thin > 0.0) {
      float blades = smoothstep(0.58, 0.74, snowNoise(p * vec2(15.0, 7.0)) * 0.65 + snowNoise(p * 1.9 + 2.0) * 0.35);
      float showing = mix(blades, mix(0.14, 0.3, wild), smoothstep(0.06, 0.4, spread)) * thin * mix(0.6, 0.85, wild);
      snow = mix(snow, c * vec3(1.02, 0.9, 0.72), showing);
    }
    // Trails of prints wander across it, one to each ${TRACK_APART} m or so: boots near the houses, and deer on the slopes.
    float printsNear = 1.0 - smoothstep(0.1, 0.32, spread);
    if (printsNear > 0.0) {
      vec2 r = vec2(dot(p, vec2(0.83, 0.56)), dot(p, vec2(-0.56, 0.83)));
      float lane = floor(r.x / ${TRACK_APART}.0);
      float off = r.x - (lane + 0.5) * ${TRACK_APART}.0 - (snowNoise(vec2(r.y * 0.035, lane * 7.3)) - 0.5) * ${TRACK_APART - 6}.0;
      float pace = mix(0.72, 0.5, wild), step_ = floor(r.y / pace), side = mod(step_, 2.0) * 2.0 - 1.0;
      vec2 from = vec2(off - side * mix(0.17, 0.1, wild), r.y - (step_ + 0.5) * pace);
      // Here and there a trail stops, or never was.
      float walked = step(0.35, snowNoise(vec2(r.y * 0.012 + 40.0, lane * 3.1)));
      float print = 1.0 - smoothstep(0.75, 1.05, length(from / mix(vec2(0.13, 0.24), vec2(0.1, 0.14), wild)));
      snow = mix(snow, snow * vec3(0.56, 0.66, 0.86), print * walked * printsNear * grassy);
    }
    c = snow;
  }
  diffuseColor.rgb = c;
}`);
    });
  }

  apply(season: Season, snow: boolean): void {
    this.season = season;
    this.snow = snow;
    SNOW_UNIFORM.value = snow ? 1 : 0;
    WINTER_UNIFORM.value = season === 'winter' ? 1 : 0;
    setBare(season === 'winter', snow);
    const ground = GROUND[season];
    this.groundUniforms.uTint.value.set(...ground.tint);
    this.groundUniforms.uGrey.value = ground.grey;
    this.countryside.color.set(fieldColour(season, snow));
    for (const kind of this.trees) {
      // Snow on bare branches lies along their tops (`bareTrees.ts`), not all over them.
      if (kind.leafy) this.paint(kind, kind.colours?.[season] ?? LEAVES[season], snow && season !== 'winter' ? 0.45 : 0);
      // Evergreen trees and bushes keep their green, with snow lying on top (`snowyBoughs.ts`).
      else this.paint(kind, kind.colours?.[season] ?? (season === 'winter' ? WINTER_NEEDLES : NEEDLES), 0);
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
      trees.crowns.setColorAt(i, colour.set(pickFor(colours, shade)).lerp(white, whiten));
      trees.crowns.setMatrixAt(i, m.fromArray(trees.matrices, i * 16));
    });
    trees.crowns.instanceColor!.needsUpdate = true;
    trees.crowns.instanceMatrix.needsUpdate = true;
  }
}
