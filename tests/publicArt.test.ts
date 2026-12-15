import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { artCircles, artSpots, caringCallShape, cougarShape, PLINTH_REACH, sculptureShape, statueShape } from '../src/publicArt';

const street = (p: number[]): MapData['roads'][number] => ({ k: 'minor', w: 8, p });
const path = (p: number[]): MapData['roads'][number] => ({ k: 'path', w: 2, p });

describe('public art', () => {
  it('reads each kind from the map: Cougar Pride, The Caring Call, another statue of a person, any other sculpture', () => {
    const spots = artSpots({
      roads: [street([-500, 0, -400, 0])],
      buildings: [],
      artworks: [{ x: 0, z: 0, k: 'c' }, { x: 10, z: 0, k: 'v' }, { x: 20, z: 0, k: 's' }, { x: 40, z: 0 }],
    });
    expect(spots.map((s) => s.kind)).toEqual(['cougar', 'caringCall', 'statue', 'sculpture']);
  });

  it('steps a piece mapped on the street back off it', () => {
    const [spot] = artSpots({ roads: [street([-50, 0, 50, 0])], buildings: [], artworks: [{ x: 0, z: 0.5 }] });
    expect(Math.abs(spot.z)).toBeGreaterThan(4);
  });

  it('faces the nearest path', () => {
    // A path running east-west 5 m to the south (+z): the front (+z once turned by heading) points at it.
    const [spot] = artSpots({ roads: [street([-500, 0, -400, 0]), path([-20, 5, 20, 5])], buildings: [], artworks: [{ x: 0, z: 0 }] });
    expect(Math.sin(spot.heading)).toBeCloseTo(0, 5);
    expect(Math.cos(spot.heading)).toBeCloseTo(1, 5);
  });

  it('gives each plinth one circle, as wide as the plinth reaches', () => {
    const circles = artCircles([{ x: 1, z: 2, heading: 0, kind: 'cougar' }, { x: 5, z: 6, heading: 0, kind: 'statue' }]);
    expect(circles).toEqual([{ x: 1, z: 2, r: PLINTH_REACH.cougar }, { x: 5, z: 6, r: PLINTH_REACH.statue }]);
  });

  it('builds each piece standing on the ground, its lower part inside its circle', () => {
    const pieces = [[cougarShape(), PLINTH_REACH.cougar, 5], [caringCallShape(), PLINTH_REACH.caringCall, 2.5], [statueShape(), PLINTH_REACH.statue, 4], [sculptureShape(), PLINTH_REACH.sculpture, 3.5]] as const;
    for (const [shape, reach, tallest] of pieces) {
      shape.computeBoundingBox();
      const b = shape.boundingBox!;
      expect(b.min.y).toBeLessThanOrEqual(0);
      expect(b.min.y).toBeGreaterThan(-0.3);
      expect(b.max.y).toBeGreaterThan(1.5);
      expect(b.max.y).toBeLessThan(tallest);
      const position = shape.getAttribute('position');
      let farthest = 0;
      // What a car could bump: everything in the bottom 1.5 m (Cougar Pride's head reaches out over its pedestal, high up).
      for (let i = 0; i < position.count; i++) if (position.getY(i) < 1.5) farthest = Math.max(farthest, Math.hypot(position.getX(i), position.getZ(i)));
      expect(farthest).toBeLessThan(reach + 0.3);
      expect(shape.getAttribute('color').count).toBe(shape.getAttribute('position').count);
    }
  });

  it('makes Cougar Pride stand about 15 feet tall on its pedestal, as WSU describes it', () => {
    const shape = cougarShape();
    shape.computeBoundingBox();
    expect(shape.boundingBox!.max.y).toBeGreaterThan(3.8);
    expect(shape.boundingBox!.max.y).toBeLessThan(4.8);
  });
});
