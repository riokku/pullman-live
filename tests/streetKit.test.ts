import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PANEL_LENGTH, PROPS, type PropKind } from '../src/drive/smashables';
import { buildStreetThing } from '../src/drive/streetKit';

const kinds = Object.keys(PROPS) as PropKind[];
const bounds = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);

describe('the storybook street things', () => {
  it('builds every kind, coloured, standing on the ground at the origin', () => {
    for (const kind of kinds) {
      const thing = buildStreetThing(kind);
      expect(thing.getAttribute('color').count, kind).toBe(thing.getAttribute('position').count);
      const box = bounds(thing);
      expect(box.min.y, kind).toBeCloseTo(0, 2);
      expect(Math.abs(box.min.x + box.max.x), kind).toBeLessThan(0.3);
    }
  });

  it('keeps them life-size', () => {
    const height = (kind: PropKind) => bounds(buildStreetThing(kind)).max.y;
    expect(height('fence')).toBeGreaterThan(0.9);
    expect(height('fence')).toBeLessThan(1.2);
    expect(bounds(buildStreetThing('fence')).max.z).toBeCloseTo(PANEL_LENGTH / 2, 1);
    expect(height('mailbox')).toBeGreaterThan(1.1);
    expect(height('mailbox')).toBeLessThan(1.4);
    expect(height('bin')).toBeGreaterThan(0.95);
    expect(height('bin')).toBeLessThan(1.15);
    expect(height('sign')).toBeGreaterThan(2.6);
    expect(height('sign')).toBeLessThan(3);
    expect(height('cone')).toBeGreaterThan(0.6);
    expect(height('cone')).toBeLessThan(0.8);
    expect(height('litterBin')).toBeGreaterThan(0.9);
    expect(height('litterBin')).toBeLessThan(1.05);
  });

  it('keeps each small: hundreds of them can be out at once', () => {
    // Downtown's litter bins are the map's own model, slats and all: there are only a few dozen of them.
    for (const kind of kinds) expect(buildStreetThing(kind).getAttribute('position').count / 3, kind).toBeLessThan(kind === 'litterBin' ? 600 : 260);
  });

  it("keeps a bin's body pale, so each bin's own colour shows", () => {
    const thing = buildStreetThing('bin');
    const colour = thing.getAttribute('color');
    const position = thing.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > 0.5 && position.getY(i) < 0.85) expect(Math.min(colour.getX(i), colour.getY(i), colour.getZ(i))).toBeGreaterThan(0.75);
    }
  });
});
