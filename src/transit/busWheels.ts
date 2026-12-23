import type * as THREE from 'three';
import { patchShader } from '../shaderPatch';

/** Further than this in one step (metres), a bus has been moved to a new place, not driven there. */
const JUMP = 25;

/**
 * How far a bus's wheels have turned (radians, forward positive) after it moves by `dx`, `dz`
 * facing `heading` (0 north, clockwise), on wheels of this `radius`. Kept within one turn, so it
 * stays exact however far the bus goes.
 */
export function rolled(turned: number, dx: number, dz: number, heading: number, radius: number): number {
  const ahead = dx * Math.sin(heading) - dz * Math.cos(heading);
  if (Math.abs(ahead) > JUMP) return turned;
  return (turned + ahead / radius) % (Math.PI * 2);
}

/** Turns a bus's wheels by `spin` (radians, forward positive) about the axles its corners carry in `axle`. */
export function turnWheels(material: THREE.Material, spin: { value: number }): void {
  patchShader(material, 'bus-wheels', (shader) => {
    shader.uniforms.uWheelSpin = spin;
    shader.vertexShader = shader.vertexShader
      // The bus faces north (-z), so rolling forward carries the top of a wheel towards -z.
      .replace('#include <common>', `#include <common>
attribute vec3 axle;
uniform float uWheelSpin;
vec2 rollBus(vec2 yz) {
  float c = cos(uWheelSpin), s = -sin(uWheelSpin);
  return vec2(yz.x * c - yz.y * s, yz.x * s + yz.y * c);
}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (axle.z > 0.5) objectNormal.yz = rollBus(objectNormal.yz);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (axle.z > 0.5) transformed.yz = axle.xy + rollBus(transformed.yz - axle.xy);');
  });
}
