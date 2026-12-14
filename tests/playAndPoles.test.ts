import { describe, expect, it } from 'vitest';
import type { PlayKind } from '../src/playgrounds';
import { PLAY_CIRCLES, POLE_RADIUS, playCircles, poleCircles } from '../src/drive/playAndPoles';
import { FurnitureIndex } from '../src/drive/streetFurniture';

/** The car's body, as one of its circles (about a taxi's). */
const CAR = 1;

describe('street-light poles in drive mode', () => {
  const lights = [
    { x: 10, z: 0, pole: { x: 12, z: 0, heading: 0 } },
    { x: 50, z: 0, pole: null },
  ];

  it('makes each pole a circle the size of its foot, and skips lights with no pole', () => {
    expect(poleCircles(lights)).toEqual([{ x: 12, z: 0, r: POLE_RADIUS }]);
  });

  it('pushes the car back out of a pole, away from it', () => {
    const index = new FurnitureIndex(poleCircles(lights));
    expect(index.push(12 + CAR, 0, CAR)).toMatchObject({ nx: 1, nz: 0 });
    expect(index.push(12 + CAR + POLE_RADIUS + 0.05, 0, CAR)).toBeNull();
    expect(index.push(50, 0, CAR)).toBeNull();
  });
});

describe('playground equipment in drive mode', () => {
  const kinds: PlayKind[] = ['tower', 'swings', 'climber', 'seesaw', 'rider'];

  it('has circles for every kind of equipment', () => {
    for (const kind of kinds) expect(PLAY_CIRCLES[kind].length, kind).toBeGreaterThan(0);
  });

  it('stands each piece where it is, turned the way it is drawn', () => {
    // Turned a quarter turn, the tower's slide (along +z in its own frame) runs along +x.
    const circles = playCircles([{ kind: 'tower', x: 100, z: 200, heading: Math.PI / 2, colour: 0 }]);
    const slideEnd = circles[circles.length - 1];
    expect(slideEnd.x).toBeCloseTo(102.1, 5);
    expect(slideEnd.z).toBeCloseTo(200, 5);
    // The deck is behind the middle: along -x now.
    expect(circles[0].x).toBeCloseTo(99.1, 5);
  });

  it('blocks a swing set along its whole beam, ends and middle, but not far beside it', () => {
    const index = new FurnitureIndex();
    index.add(playCircles([{ kind: 'swings', x: 0, z: 0, heading: 0, colour: 0 }]));
    for (const x of [-2.1, -1, 0, 1, 2.1]) expect(index.push(x, 0, CAR), `x ${x}`).not.toBeNull();
    expect(index.push(0, 2.5, CAR)).toBeNull();
    expect(index.push(4.2, 0, CAR)).toBeNull();
  });

  it('blocks a see-saw along its whole plank, turned the way it is drawn', () => {
    // A quarter turn: the plank (along x in its own frame) runs along -z.
    const index = new FurnitureIndex(playCircles([{ kind: 'seesaw', x: 0, z: 0, heading: Math.PI / 2, colour: 0 }]));
    for (const z of [-1.4, 0, 1.4]) expect(index.push(0, z, CAR), `z ${z}`).not.toBeNull();
    expect(index.push(1.5 + CAR, 0, CAR)).toBeNull();
  });

  it('blocks a climbing frame across its square, corners too', () => {
    const index = new FurnitureIndex(playCircles([{ kind: 'climber', x: 0, z: 0, heading: 0, colour: 0 }]));
    for (const [x, z] of [[0, 0], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9]]) expect(index.push(x, z, CAR), `${x}, ${z}`).not.toBeNull();
    expect(index.push(2 + CAR, 0, CAR)).toBeNull();
  });

  it('bumps the car off a spring rider', () => {
    const index = new FurnitureIndex(playCircles([{ kind: 'rider', x: 5, z: 5, heading: 1, colour: 2 }]));
    expect(index.push(5, 5 + CAR, CAR)).toMatchObject({ nz: 1 });
  });
});
