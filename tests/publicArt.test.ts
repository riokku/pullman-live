import { describe, expect, it } from 'vitest';
import type { MapData } from '../src/data';
import { artCircles, artSpots, cougarShape, PLINTH_REACH, sculptureShape, statueShape } from '../src/publicArt';

const street = (p: number[]): MapData['roads'][number] => ({ k: 'minor', w: 8, p });
const path = (p: number[]): MapData['roads'][number] => ({ k: 'path', w: 2, p });

describe('public art', () => {
  it('reads each kind from the map: a cougar, a statue of a person, any other sculpture', () => {
    const spots = artSpots({
      roads: [street([-500, 0, -400, 0])],
      buildings: [],
      artworks: [{ x: 0, z: 0, k: 'c' }, { x: 20, z: 0, k: 's' }, { x: 40, z: 0 }],
    });
    expect(spots.map((s) => s.kind)).toEqual(['cougar', 'statue', 'sculpture']);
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

  it('builds each bronze on its plinth, standing on the ground and inside its circle', () => {
    for (const [shape, reach, tallest] of [[cougarShape(), PLINTH_REACH.cougar, 3], [statueShape(), PLINTH_REACH.statue, 4], [sculptureShape(), PLINTH_REACH.sculpture, 3.5]] as const) {
      shape.computeBoundingBox();
      const b = shape.boundingBox!;
      expect(b.min.y).toBeLessThan(0);
      expect(b.min.y).toBeGreaterThan(-0.3);
      expect(b.max.y).toBeGreaterThan(1.5);
      expect(b.max.y).toBeLessThan(tallest);
      for (const corner of [[b.min.x, b.min.z], [b.max.x, b.max.z]]) expect(Math.hypot(corner[0], corner[1])).toBeLessThan(reach + 0.3);
      expect(shape.getAttribute('color').count).toBe(shape.getAttribute('position').count);
    }
  });
});
