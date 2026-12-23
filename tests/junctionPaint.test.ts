import { describe, expect, it } from 'vitest';
import type { MapRoad } from '../src/data';
import { JunctionPaint } from '../src/junctionPaint';

const street = (p: number[], over: Partial<MapRoad> = {}): MapRoad => ({ k: 'minor', w: 8, p, ...over });
/** Where a line along x at `z` is painted: each piece's two ends. */
const painted = (paint: JunctionPaint, road: MapRoad, z = 0) => paint.pieces([0, z, 100, z], road).map((p) => [p[0], p[p.length - 2]]);

describe('lines at junctions', () => {
  const main = street([0, 0, 100, 0], { k: 'major', w: 12 });

  it('stop about a metre short of a street they cross, and carry on after it', () => {
    expect(painted(new JunctionPaint([main, street([50, -40, 50, 40])], []), main)).toEqual([[0, 44], [56, 100]]);
  });

  it('stop at a T down the middle and on its own side, but not along the far edge', () => {
    const paint = new JunctionPaint([main, street([50, 0, 50, 40])], []);
    expect(painted(paint, main, -0.2)).toHaveLength(2);
    expect(painted(paint, main, 5.5)).toHaveLength(2);
    expect(painted(paint, main, -5.5)).toEqual([[0, 100]]);
  });

  it('run on where the street is only cut into stretches', () => {
    const on = street([100, 0, 200, 10], { k: 'major', w: 12 });
    expect(painted(new JunctionPaint([main, on], []), main)).toEqual([[0, 100]]);
  });

  it('stop where a side street meets the join between two stretches', () => {
    const on = street([100, 0, 200, 0], { k: 'major', w: 12 });
    expect(painted(new JunctionPaint([main, on, street([100, 0, 100, 40])], []), main)).toEqual([[0, 94]]);
  });

  it('run past driveways, footpaths and bridges', () => {
    const others = [street([20, -40, 20, 40], { k: 'service' }), street([50, -40, 50, 40], { k: 'path' }), street([80, -40, 80, 40], { b: 1 })];
    expect(painted(new JunctionPaint([main, ...others], []), main)).toEqual([[0, 100]]);
  });

  it('leave a crosswalk clear', () => {
    expect(painted(new JunctionPaint([main], [{ x: 50, z: 0, dx: 1, dz: 0, w: 12 }]), main)).toEqual([[0, 47], [53, 100]]);
  });

  it('leave no stub between a crosswalk and the junction', () => {
    const paint = new JunctionPaint([main, street([50, -40, 50, 40])], [{ x: 62, z: 0, dx: 1, dz: 0, w: 12 }]);
    expect(painted(paint, main)).toEqual([[0, 44], [65, 100]]);
  });

  it('keep the corners of a bending line and drop the points between', () => {
    const bend = street([0, 0, 30, 0, 60, 10]);
    expect(new JunctionPaint([bend], []).pieces(bend.p, bend)).toEqual([[0, 0, 30, 0, 60, 10]]);
  });
});
