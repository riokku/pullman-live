import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { setWaterLight, WATER_LIGHT, WATER_LIGHT_GLSL } from '../src/waterLight';

describe('water light', () => {
  it('mirrors the sky colours it is given', () => {
    setWaterLight(new THREE.Color('#ff0000'), new THREE.Color('#00ff00'), new THREE.Vector3(0, 2, 0), new THREE.Color('#ffffff'), 1);
    expect(WATER_LIGHT.uSkyTop.value.getHexString()).toBe('ff0000');
    expect(WATER_LIGHT.uSkyHorizon.value.getHexString()).toBe('00ff00');
  });

  it('keeps the sun direction a unit vector', () => {
    setWaterLight(new THREE.Color(), new THREE.Color(), new THREE.Vector3(3, 4, 0), new THREE.Color('#ffffff'), 1);
    expect(WATER_LIGHT.uSunDir.value.length()).toBeCloseTo(1, 6);
  });

  it('has no sun sparkle when the sun is down', () => {
    setWaterLight(new THREE.Color(), new THREE.Color(), new THREE.Vector3(0, 1, 0), new THREE.Color('#ffa865'), 0);
    expect(WATER_LIGHT.uSunGlint.value.r + WATER_LIGHT.uSunGlint.value.g + WATER_LIGHT.uSunGlint.value.b).toBe(0);
  });

  it('gives the shaders a uniform for each value it updates', () => {
    for (const name of Object.keys(WATER_LIGHT)) expect(WATER_LIGHT_GLSL).toContain(`uniform ${typeof WATER_LIGHT[name as keyof typeof WATER_LIGHT].value === 'number' ? 'float' : 'vec3'} ${name};`);
    expect(WATER_LIGHT_GLSL).toContain('vec4 waterSheen(');
    expect(WATER_LIGHT_GLSL).toContain('vec3 waterRipple(');
  });
});
