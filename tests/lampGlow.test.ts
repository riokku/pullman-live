import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GLOW_FAR, GLOW_NEAR, glowWidth, HEADLAMP, LAMP_GLOW_PARS, TAIL_LAMP } from '../src/lampGlow';
import { loadTrafficLooks, TRAFFIC_LENGTH } from '../src/trafficCars';

describe('the glows on car lamps', () => {
  it('are small up close and grow with distance, so far-off cars still show', () => {
    expect(glowWidth(5)).toBe(GLOW_NEAR);
    expect(glowWidth(50)).toBeGreaterThan(GLOW_NEAR);
    expect(glowWidth(50)).toBeLessThan(GLOW_FAR);
    expect(glowWidth(500)).toBeCloseTo(GLOW_FAR);
  });

  it('have the same widths in the shader', () => {
    expect(LAMP_GLOW_PARS).toContain(`mix(${GLOW_NEAR.toFixed(2)}, ${GLOW_FAR.toFixed(2)}`);
  });

  it('sit on the tail lamps of every traffic car', async () => {
    for (const look of await loadTrafficLooks()) {
      const position = look.getAttribute('position'), tail = look.getAttribute('tail');
      const box = new THREE.Box3(), p = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        if (tail.getX(i) > 0 && position.getX(i) > 0) box.expandByPoint(p.fromBufferAttribute(position, i));
      }
      const middle = box.getCenter(new THREE.Vector3());
      const ground = look.boundingBox!.min.y;
      expect(Math.abs(middle.x - TAIL_LAMP.side)).toBeLessThan(0.1);
      expect(Math.abs(middle.y - ground - TAIL_LAMP.up)).toBeLessThan(0.15);
      expect(Math.abs(box.min.z + TAIL_LAMP.out)).toBeLessThan(0.12);
    }
  });

  it('stay within the car, front and back', () => {
    for (const lamp of [HEADLAMP, TAIL_LAMP]) expect(lamp.out).toBeLessThan(TRAFFIC_LENGTH / 2);
  });
});
