import * as THREE from 'three';
import { NIGHT_UNIFORM } from './dayNight';
import { patchShader } from './shaderPatch';

/**
 * Lamplight (decision 0172): after dark each street light, lamp post and front door casts a warm
 * pool over whatever is near it (street, lawn, house front, tree, parked car).
 *
 * Three thousand real lights would be far too slow, so the light is worked out once, as the map
 * loads, into one small picture of the town seen from above: how strongly each spot is lit, and how
 * high the ground is there. Every surface looks itself up in it. Light fades with height above the
 * ground, so roofs and treetops stay in the blue night.
 */

/** One source of light: where it is, how far its pool reaches (metres), and how bright its middle is (0 to 1). */
export interface Pool { x: number; z: number; reach: number; strength: number }

export const STREET_POOL = { reach: 17, strength: 1 } as const;
export const GLOBE_POOL = { reach: 12, strength: 0.85 } as const;
/** What a ball field's floodlight throws on the grass. */
export const FLOOD_POOL = { reach: 36, strength: 0.8 } as const;
export const DOOR_POOL = { reach: 7, strength: 0.6 } as const;

/** The ground heights are kept in one byte each, in steps of this many metres (the map rises about 133 m). */
export const HEIGHT_STEP = 0.6;

interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

/** The town's lamplight seen from above: two bytes a pixel, the light and the ground's height. */
export interface LightMap { data: Uint8Array; width: number; height: number }

/** How bright a pool is this far from its middle, as a share of `reach`: soft all the way out, nothing at the edge. */
export function poolFalloff(share: number): number {
  return share >= 1 ? 0 : (1 - share * share) ** 2;
}

/** Works out the light map, `width` pixels wide. Where pools overlap their light joins softly, never past full. */
export function paintLight(pools: readonly Pool[], bounds: Bounds, width: number, groundAt: (x: number, z: number) => number): LightMap {
  const metres = (bounds.maxX - bounds.minX) / width;
  const height = Math.max(1, Math.round((bounds.maxZ - bounds.minZ) / metres));
  const data = new Uint8Array(width * height * 2);
  for (const { x, z, reach, strength } of pools) {
    // Two pixels past the edge get the ground's height too, so blending between pixels stays right there.
    const around = reach + metres * 2;
    const c0 = Math.max(0, Math.floor((x - around - bounds.minX) / metres)), c1 = Math.min(width - 1, Math.floor((x + around - bounds.minX) / metres));
    const r0 = Math.max(0, Math.floor((z - around - bounds.minZ) / metres)), r1 = Math.min(height - 1, Math.floor((z + around - bounds.minZ) / metres));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const px = bounds.minX + (c + 0.5) * metres, pz = bounds.minZ + (r + 0.5) * metres;
        const i = (r * width + c) * 2;
        const before = data[i] / 255;
        const added = strength * poolFalloff(Math.hypot(px - x, pz - z) / reach);
        data[i] = Math.round(255 * (1 - (1 - before) * (1 - added)));
        data[i + 1] = Math.min(255, Math.max(0, Math.round(groundAt(px, pz) / HEIGHT_STEP)));
      }
    }
  }
  return { data, width, height };
}

/** Lights the town's surfaces from the light map. */
export class LampLight {
  private readonly lit = new WeakSet<THREE.Material>();
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(map: LightMap, bounds: Bounds) {
    const texture = new THREE.DataTexture(map.data, map.width, map.height, THREE.RGFormat, THREE.UnsignedByteType);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    this.uniforms = {
      uLampMap: { value: texture },
      uLampBounds: { value: new THREE.Vector4(bounds.minX, bounds.minZ, 1 / (bounds.maxX - bounds.minX), 1 / (bounds.maxZ - bounds.minZ)) },
      uLampNight: NIGHT_UNIFORM,
    };
  }

  /** Lets every shaded surface under `root` catch the lamplight. Safe to call again as more is added. */
  shineOn(root: THREE.Object3D): void {
    root.traverse((object) => {
      const { material } = object as THREE.Mesh;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        if (m instanceof THREE.MeshLambertMaterial) this.shineOnPaint(m);
      }
    });
  }

  /** Lets one material catch the lamplight. */
  shineOnPaint(material: THREE.MeshLambertMaterial): void {
    if (this.lit.has(material)) return;
    this.lit.add(material);
    patchShader(material, 'lamplight', (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLampWorld;')
        .replace('#include <project_vertex>', `#include <project_vertex>
vec4 lampWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
lampWorld = instanceMatrix * lampWorld;
#endif
vLampWorld = (modelMatrix * lampWorld).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vLampWorld;
uniform sampler2D uLampMap;
uniform vec4 uLampBounds;
uniform float uLampNight;`)
        // After every surface has its final colour (seasons, snow, painted tiles), so the light falls on that.
        .replace('#include <lights_fragment_begin>', `if (uLampNight > 0.01) {
  vec2 lamp = texture2D(uLampMap, (vLampWorld.xz - uLampBounds.xy) * uLampBounds.zw).rg;
  float above = vLampWorld.y - lamp.g * ${(255 * HEIGHT_STEP).toFixed(1)};
  float glow = lamp.r * (1.0 - smoothstep(2.5, 9.0, above)) * uLampNight;
  // Lamplight is orange enough to warm even green grass, so part of it ignores the surface's own hue.
  vec3 lampSurface = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), 0.4);
  // Amber at the edge of the pool, paler and brighter in its middle.
  totalEmissiveRadiance += lampSurface * mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.7, 0.36), glow) * glow * 1.4;
}
#include <lights_fragment_begin>`);
    });
  }
}
