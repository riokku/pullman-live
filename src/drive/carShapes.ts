import * as THREE from 'three';
import type { CarKind } from './cars';
import { merged, painted } from './scenery';

/**
 * Simple stand-in shapes for the cars you can pick, until each is modelled
 * in Blender: coloured boxes and wheels, 1 unit = 1 m, the car's middle at
 * ground level, its nose towards +z.
 */

const TYRE = '#262626';
const WINDOWS = '#3b4450';

/** A box `w` wide, `h` tall and `l` long, its bottom `y` up and its middle `z` along the car. */
function box(w: number, h: number, l: number, y: number, z: number, colour: string, x = 0): THREE.BufferGeometry {
  return painted(new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z), colour);
}

/** A pair of wheels `r` in radius and `w` wide, their outsides `span` apart, `z` along the car. */
function wheels(r: number, w: number, span: number, z: number): THREE.BufferGeometry[] {
  // Ten-sided wheels sit on a flat side, which is a little under `r` from the axle.
  return [-1, 1].map((side) =>
    painted(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(side * (span - w) / 2, r * Math.cos(Math.PI / 10), z), TYRE));
}

/** A car body with a window cabin on top, on four wheels. */
function car(o: { colour: string; w: number; l: number; bodyH: number; lift: number; cabin: [w: number, h: number, l: number, z: number]; wheel: number; axle: number }): THREE.BufferGeometry[] {
  const [cw, ch, cl, cz] = o.cabin;
  return [
    box(o.w, o.bodyH, o.l, o.lift, 0, o.colour),
    box(cw, ch, cl, o.lift + o.bodyH, cz, WINDOWS),
    box(cw + 0.06, 0.1, cl * 0.8, o.lift + o.bodyH + ch, cz, o.colour),
    ...wheels(o.wheel, 0.3, o.w + 0.04, o.axle),
    ...wheels(o.wheel, 0.3, o.w + 0.04, -o.axle),
  ];
}

const SHAPES: Record<CarKind, () => THREE.BufferGeometry[]> = {
  taxi: () => [
    ...car({ colour: '#f2b632', w: 2.05, l: 5, bodyH: 0.8, lift: 0.3, cabin: [1.8, 0.66, 2.5, -0.2], wheel: 0.38, axle: 1.55 }),
    box(0.7, 0.24, 0.3, 1.86, -0.2, '#fff6dc'),
    box(2.07, 0.14, 2.2, 0.72, -0.1, '#2b2b2b'),
  ],
  hatchback: () => car({ colour: '#2a9d8f', w: 1.85, l: 3.8, bodyH: 0.72, lift: 0.28, cabin: [1.65, 0.72, 2.2, -0.45], wheel: 0.34, axle: 1.2 }),
  pickup: () => [
    ...car({ colour: '#b8402f', w: 2.15, l: 5.5, bodyH: 0.9, lift: 0.45, cabin: [1.95, 0.8, 1.9, 0.75], wheel: 0.46, axle: 1.8 }),
    // The open bed at the back: a dark floor inside the side walls.
    box(1.85, 0.06, 2.3, 1.3, -1.45, '#4a2a22'),
  ],
  tractor: () => [
    box(1.1, 0.9, 2.2, 0.55, 0.75, '#c8372d'), // bonnet
    box(1.3, 0.25, 1.5, 0.75, -0.7, '#c8372d'), // floor under the cab
    box(1.45, 1.35, 1.3, 1.0, -0.7, WINDOWS), // cab
    box(1.65, 0.12, 1.6, 2.35, -0.7, '#c8372d'), // roof
    box(0.12, 0.85, 0.12, 1.45, 1.35, '#2b2b2b', 0.35), // exhaust stack
    ...wheels(0.85, 0.5, 2.2, -0.75),
    ...wheels(0.48, 0.32, 1.75, 1.3),
  ],
};

/** The stand-in shape for a car, ready to draw with a white, vertex-coloured material. */
export function carShape(kind: CarKind): THREE.BufferGeometry {
  return merged(SHAPES[kind]());
}
