import { CRIMSON } from '../transit/busWrap';
import * as THREE from 'three';
import type { CarKind } from './cars';
import type { Side } from './damage';
import { merged, painted } from './scenery';

/**
 * Simple stand-in shapes for the cars you can pick, shown for a moment
 * until each car's model is ready (`carModels.ts`): coloured boxes and wheels, 1 unit = 1 m, the car's middle at
 * ground level, its nose towards +z (and its left side towards +x).
 *
 * Each shape also carries a `give` for every corner: 1 where a knock can
 * dent it, 0 for the tyres, which keep their shape (see `damage.ts`).
 */

const TYRE = '#262626';
const WINDOWS = '#3b4450';

/** A window, for cracking: the middle of the glass, which way it faces, and how wide and tall it is. */
export interface Pane {
  side: Side;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** how far the glass leans in towards the car for every metre up it (0, or left out: upright) */
  lean?: number;
}

/** The bits of a car that damage needs to know about. */
export interface CarParts {
  /** the car's paint, for bits that fly off */
  paint: string;
  /** how high up the body a dent is centred */
  bodyMid: number;
  /** where smoke comes out of a battered car: the top of the bonnet */
  bonnet: [x: number, y: number, z: number];
  panes: Pane[];
}

/** A box `w` wide, `h` tall and `l` long, its bottom `y` up and its middle `z` along the car, cut into `cuts` pieces each way so it can dent. */
function box(w: number, h: number, l: number, y: number, z: number, colour: string, x = 0, cuts: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  return painted(new THREE.BoxGeometry(w, h, l, ...cuts).translate(x, y + h / 2, z), colour);
}

/** A pair of wheels `r` in radius and `w` wide, their outsides `span` apart, `z` along the car. They never dent. */
function wheels(r: number, w: number, span: number, z: number): THREE.BufferGeometry[] {
  // Ten-sided wheels sit on a flat side, which is a little under `r` from the axle.
  return [-1, 1].map((side) =>
    withGive(painted(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(side * (span - w) / 2, r * Math.cos(Math.PI / 10), z), TYRE), 0));
}

/** The glass on each side of a cabin `w` wide, `h` tall and `l` long, its bottom `y` up and its middle `z` along the car. */
function panesOf(w: number, h: number, l: number, y: number, z: number): Pane[] {
  const mid = y + h / 2;
  return [
    { side: 'front', x: 0, y: mid, z: z + l / 2, w, h },
    { side: 'back', x: 0, y: mid, z: z - l / 2, w, h },
    { side: 'left', x: w / 2, y: mid, z, w: l, h },
    { side: 'right', x: -w / 2, y: mid, z, w: l, h },
  ];
}

interface Body {
  colour: string; w: number; l: number; bodyH: number; lift: number;
  cabin: [w: number, h: number, l: number, z: number];
  wheel: number; axle: number;
}

/** A car body with a window cabin on top, on four wheels. */
function car(o: Body): THREE.BufferGeometry[] {
  const [cw, ch, cl, cz] = o.cabin;
  return [
    box(o.w, o.bodyH, o.l, o.lift, 0, o.colour, 0, [2, 2, 6]),
    box(cw, ch, cl, o.lift + o.bodyH, cz, WINDOWS, 0, [2, 1, 2]),
    box(cw + 0.06, 0.1, cl * 0.8, o.lift + o.bodyH + ch, cz, o.colour, 0, [2, 1, 2]),
    ...wheels(o.wheel, 0.3, o.w + 0.04, o.axle),
    ...wheels(o.wheel, 0.3, o.w + 0.04, -o.axle),
  ];
}

/** Where damage shows on a car built by `car`. */
function partsOf(o: Body): CarParts {
  const [cw, ch, cl, cz] = o.cabin;
  const top = o.lift + o.bodyH;
  return {
    paint: o.colour,
    bodyMid: o.lift + o.bodyH * 0.5,
    bonnet: [0, top, (cz + cl / 2 + o.l / 2) / 2],
    panes: panesOf(cw, ch, cl, top, cz),
  };
}

const TAXI: Body = { colour: '#f2b632', w: 2.05, l: 5, bodyH: 0.8, lift: 0.3, cabin: [1.8, 0.66, 2.5, -0.2], wheel: 0.38, axle: 1.55 };
const HATCHBACK: Body = { colour: '#2a9d8f', w: 1.85, l: 3.8, bodyH: 0.72, lift: 0.28, cabin: [1.65, 0.72, 2.2, -0.45], wheel: 0.34, axle: 1.2 };
const PICKUP: Body = { colour: '#b8402f', w: 2.15, l: 5.5, bodyH: 0.9, lift: 0.45, cabin: [1.95, 0.8, 1.9, 0.75], wheel: 0.46, axle: 1.8 };
const TRACTOR_RED = '#c8372d';
/** The stand-in for the bus you drive, and the chips that fly off it, are the crimson of its painting (`transit/busWrap.ts`). */
export const BUS_RED = CRIMSON;

const SHAPES: Record<CarKind, () => THREE.BufferGeometry[]> = {
  taxi: () => [
    ...car(TAXI),
    box(0.7, 0.24, 0.3, 1.86, -0.2, '#fff6dc'),
    box(2.07, 0.14, 2.2, 0.72, -0.1, '#2b2b2b', 0, [2, 1, 3]),
  ],
  hatchback: () => car(HATCHBACK),
  pickup: () => [
    ...car(PICKUP),
    // The open bed at the back: a dark floor inside the side walls.
    box(1.85, 0.06, 2.3, 1.3, -1.45, '#4a2a22', 0, [2, 1, 3]),
  ],
  tractor: () => [
    box(1.1, 0.9, 2.2, 0.55, 0.75, TRACTOR_RED, 0, [2, 2, 3]), // bonnet
    box(1.3, 0.25, 1.5, 0.75, -0.7, TRACTOR_RED, 0, [2, 1, 2]), // floor under the cab
    box(1.45, 1.35, 1.3, 1.0, -0.7, WINDOWS, 0, [2, 2, 2]), // cab
    box(1.65, 0.12, 1.6, 2.35, -0.7, TRACTOR_RED, 0, [2, 1, 2]), // roof
    box(0.12, 0.85, 0.12, 1.45, 1.35, '#2b2b2b', 0.35), // exhaust stack
    ...wheels(0.85, 0.5, 2.2, -0.75),
    ...wheels(0.48, 0.32, 1.75, 1.3),
  ],
  bus: () => [
    box(2.66, 2.6, 10.4, 0.42, 0, BUS_RED, 0, [2, 2, 8]),
    box(2.7, 0.3, 10.4, 3.0, 0, '#fbf3e4', 0, [2, 1, 8]),
    ...wheels(0.66, 0.42, 2.76, 3.2),
    ...wheels(0.66, 0.42, 2.76, -2.9),
  ],
};

const PARTS: Record<CarKind, CarParts> = {
  taxi: partsOf(TAXI),
  hatchback: partsOf(HATCHBACK),
  pickup: partsOf(PICKUP),
  tractor: { paint: TRACTOR_RED, bodyMid: 1.0, bonnet: [0, 1.45, 1.1], panes: panesOf(1.45, 1.35, 1.3, 1.0, -0.7) },
  bus: { paint: BUS_RED, bodyMid: 1.4, bonnet: [0, 1.1, 5.2], panes: panesOf(2.72, 0.8, 10.06, 1.62, 0) },
};

/** The stand-in shape for a car, ready to draw with a white, vertex-coloured material. */
export function carShape(kind: CarKind): THREE.BufferGeometry {
  return merged(SHAPES[kind]().map((part) => part.getAttribute('give') ? part : withGive(part, 1)));
}

/** Where damage shows on a car: its paint, its windows and its bonnet. */
export function carParts(kind: CarKind): CarParts {
  return PARTS[kind];
}

/** Marks every corner of a part as able to dent (1) or not (0). */
function withGive(geometry: THREE.BufferGeometry, give: number): THREE.BufferGeometry {
  geometry.setAttribute('give', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(give), 1));
  return geometry;
}
