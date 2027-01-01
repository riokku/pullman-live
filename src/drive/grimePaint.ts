import * as THREE from 'three';
import { patchShader } from '../shaderPatch';
import { type Dirt, DIRT_COLOURS, type Grime } from './grime';

const COLOURS = Object.entries(DIRT_COLOURS).map(([kind, colour]) => [kind as Dirt, new THREE.Color(colour)] as const);

/**
 * Shows the dirt on a car's paint: thickest along the sills and behind the wheels, in spatters
 * that climb the doors as it builds up. Call after `carFinish`, whose brush noise it uses. Only the
 * car's own body (what can dent) gets dirty, not the people in it, who share the paint.
 */
export class GrimePaint {
  private readonly amount = { value: 0 };
  private readonly colour = { value: new THREE.Color(DIRT_COLOURS.dust) };

  on(material: THREE.MeshLambertMaterial): void {
    patchShader(material, 'grime', (shader) => {
      shader.uniforms.uGrime = this.amount;
      shader.uniforms.uGrimeColour = this.colour;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float give;\nvarying float vBodywork;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBodywork = give;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGrime;\nuniform vec3 uGrimeColour;\nvarying float vBodywork;')
        .replace('#include <alphamap_fragment>', `
if (uGrime > 0.0 && vBodywork > 0.5) {
  vec2 on = vec2(vOnCar.z + vOnCar.x * 0.35, vOnCar.y);
  float patchy = carNoise(on * vec2(2.2, 3.0) + 31.0), spots = carNoise(on * 13.0 + 7.0), fine = carNoise(on * 34.0);
  // A coat from the sills up...
  float reach = uGrime * 1.6 - 0.25 - max(0.0, vOnCar.y - 0.3) * 1.35;
  float coat = smoothstep(0.0, 0.55, reach + (patchy - 0.5) * 1.1) * (0.72 + 0.2 * fine);
  // ...and spatters thrown up above it.
  float spatter = smoothstep(0.72, 0.8, spots + uGrime * 0.28 - max(0.0, vOnCar.y - 0.6) * 0.16) * smoothstep(0.05, 0.3, uGrime) * 0.85;
  diffuseColor.rgb = mix(diffuseColor.rgb, uGrimeColour * (0.86 + 0.24 * patchy), max(coat, spatter));
}
#include <alphamap_fragment>`);
    });
  }

  show(grime: Grime): void {
    this.amount.value = grime.amount;
    if (grime.amount <= 0) return;
    this.colour.value.setRGB(0, 0, 0);
    for (const [kind, colour] of COLOURS) {
      const share = grime.mix[kind];
      this.colour.value.r += colour.r * share; this.colour.value.g += colour.g * share; this.colour.value.b += colour.b * share;
    }
  }
}
