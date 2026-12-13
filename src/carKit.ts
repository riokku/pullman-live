import * as THREE from 'three';
import { box, offsetOutline, paintedLight, profileSlab, roundedSlab, sideShape } from './vehicleKit';

/**
 * The storybook cars, built in code (docs/storybook-style.md: "a little rounder and shorter,
 * with big wheels and chunky bumpers, like toys"; decision 0026). Each car is a group of parts
 * whose material names say what they are, the same way the Blender cars' did, so the traffic
 * (`trafficCars.ts`) reads them the same: `_paint` takes the car's own colour, `_tyre` and `_hub`
 * are the wheels, `_lamp` the headlamps and `_tail` the tail lamps. Every part carries the painted
 * light (warm on top, cool underneath) in a `light` attribute, one colour a corner.
 *
 * Built facing +z with the left side towards +x, the wheels on the ground at 0.
 */
export interface CarSpec {
  name: string;
  /** The car's own colour, for its painted parts (the traffic paints over it). */
  paint: string;
  length: number;
  width: number;
  /** The top of the body (the bonnet and boot), where the windows start. */
  belt: number;
  /** The cabin seen from the side, anticlockwise from the bottom of the windscreen: (z along the car, y up). */
  cabin: [number, number][];
  /** Where the middle pillar is, along the car (one between front and back windows). */
  pillar: number;
  wheel: number;
  axles: [front: number, back: number];
  /** A pickup's open bed behind the cab, from this far along the car to the back. */
  bed?: number;
}

const COLOURS = {
  glass: '#2c5566',
  tyre: '#2b2b30',
  hub: '#d9d4c7',
  arch: '#1f2026',
  bumper: '#3f434c',
  grille: '#2a2c31',
  lamp: '#fff1c9',
  tail: '#c8372d',
  plate: '#f4eedc',
  bed: '#4a3b30',
};

/** The three looks of the made-up traffic (the drive-mode cars are still the Blender ones). */
export const TRAFFIC_CARS: readonly CarSpec[] = [
  {
    name: 'saloon', paint: '#f2b632', length: 4.6, width: 1.9, belt: 0.92,
    cabin: [[0.85, 0.92], [0.1, 1.52], [-0.95, 1.52], [-1.55, 0.92]],
    pillar: -0.42, wheel: 0.42, axles: [1.45, -1.45],
  },
  {
    name: 'hatchback', paint: '#2a9d8f', length: 4.0, width: 1.85, belt: 0.95,
    cabin: [[0.55, 0.95], [-0.15, 1.58], [-1.65, 1.58], [-1.95, 0.95]],
    pillar: -0.85, wheel: 0.42, axles: [1.22, -1.3],
  },
  {
    name: 'pickup', paint: '#b8402f', length: 5.2, width: 2.0, belt: 1.15,
    cabin: [[1.0, 1.15], [0.45, 1.86], [-0.4, 1.86], [-0.48, 1.15]],
    pillar: 0.0, wheel: 0.5, axles: [1.65, -1.75], bed: -0.62,
  },
];

/** Builds a car as a group of named parts (see `CarSpec`). */
export function buildCar(spec: CarSpec): THREE.Group {
  const { name, length, width, belt, cabin, wheel, axles } = spec;
  const front = length / 2, back = -length / 2;
  const half = width / 2;
  const tall = Math.max(...cabin.map(([, y]) => y));
  const parts = new Map<string, THREE.BufferGeometry[]>();
  const add = (part: string, geometry: THREE.BufferGeometry) => {
    const list = parts.get(part) ?? [];
    list.push(geometry);
    parts.set(part, list);
  };
  const colours: Record<string, string> = { ...COLOURS, paint: spec.paint };

  // The body up to the belt, rounded at the ends; the cabin on top, a little narrower, with soft corners.
  add('paint', roundedSlab(back, front, 0.3, belt, width, { topFront: 0.3, topBack: 0.26, bottomFront: 0.22, bottomBack: 0.22 }));
  const cabinWidth = width - 0.18;
  add('paint', profileSlab(cabin, cabinWidth, 0.16));

  // Glass: the windscreen and back window along the cabin's sloping ends, and a window each side split by a pillar.
  const [windscreenFoot, windscreenTop, backTop, backFoot] = cabin;
  add('glass', pane(windscreenFoot, windscreenTop, cabinWidth - 0.3));
  add('glass', pane(backTop, backFoot, cabinWidth - 0.34));
  const window = offsetOutline(cabin, -0.1).map(([z, y]) => [z, Math.max(y, belt + 0.06)] as [number, number]);
  for (const side of [1, -1]) {
    add('glass', sideShape(window, side * (cabinWidth / 2 + 0.012)));
    add('paint', box(0.04, tall - belt - 0.08, 0.14, side * (cabinWidth / 2 + 0.02), belt, spec.pillar));
    // A chunky mirror by the bottom of the windscreen, sitting on the body's shoulder against the cabin.
    add('paint', box(0.2, 0.16, 0.1, side * (cabinWidth / 2 + 0.09), belt - 0.02, windscreenFoot[0] - 0.12));
  }

  // A pickup's bed: a dark floor sunk into the body behind the cab, with the body's sides and tailgate round it.
  if (spec.bed !== undefined) {
    const bedFront = spec.bed, bedBack = back + 0.12;
    add('bed', box(width - 0.24, 0.04, bedFront - bedBack, 0, belt + 0.002, (bedFront + bedBack) / 2));
    for (const side of [1, -1]) add('paint', box(0.1, 0.12, bedFront - bedBack + 0.1, side * (half - 0.07), belt, (bedFront + bedBack) / 2));
    add('paint', box(width - 0.04, 0.12, 0.1, 0, belt, bedBack + 0.02));
  }

  // Chunky bumpers, a grille, round headlamps, tall tail lamps and a number plate.
  add('bumper', roundedSlab(front - 0.14, front + 0.12, 0.24, 0.52, width + 0.06, { topFront: 0.1, topBack: 0, bottomFront: 0.1, bottomBack: 0 }));
  add('bumper', roundedSlab(back - 0.12, back + 0.14, 0.24, 0.52, width + 0.06, { topFront: 0, topBack: 0.1, bottomFront: 0, bottomBack: 0.1 }));
  add('grille', box(width * 0.36, belt - 0.62, 0.04, 0, 0.56, front - 0.005));
  for (const side of [1, -1]) {
    add('lamp', new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10).rotateX(Math.PI / 2).translate(side * (half - 0.3), belt - 0.2, front + 0.01));
    add('tail', box(0.2, 0.26, 0.05, side * (half - 0.22), belt - 0.36, back - 0.005));
  }
  add('plate', box(0.42, 0.13, 0.04, 0, 0.58, back - 0.01));

  // Big wheels in dark arches, with cream hubcaps; the tyres stand a little proud of the body.
  const axleY = wheel * Math.cos(Math.PI / 12);
  for (const z of axles) {
    for (const side of [1, -1]) {
      add('arch', new THREE.CircleGeometry(wheel + 0.1, 12, 0, Math.PI).rotateY((side * Math.PI) / 2).translate(side * (half + 0.004), axleY, z));
      add('tyre', new THREE.CylinderGeometry(wheel, wheel, 0.32, 12).rotateZ(Math.PI / 2).translate(side * (half - 0.12), axleY, z));
      add('hub', new THREE.CylinderGeometry(wheel * 0.5, wheel * 0.5, 0.04, 10).rotateZ(Math.PI / 2).translate(side * (half + 0.055), axleY, z));
    }
  }

  const car = new THREE.Group();
  car.name = name;
  for (const [part, pieces] of parts) {
    const geometry = lit(pieces, tall);
    car.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: `${name}_${part}`, color: colours[part] })));
  }
  return car;
}

/** A thin pane of glass lying along the cabin edge from `a` to `b` (z, y), `width` across, just outside it. */
function pane(a: [number, number], b: [number, number], width: number): THREE.BufferGeometry {
  const dz = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dz, dy);
  // Out of the cabin: the edge's normal, to the right of the direction of travel round the (anticlockwise) outline.
  const nz = dy / length, ny = -dz / length;
  const angle = Math.atan2(dy, dz);
  return new THREE.BoxGeometry(width, 0.03, length - 0.24)
    .rotateX(-angle)
    .translate(0, (a[1] + b[1]) / 2 + ny * 0.012, (a[0] + b[0]) / 2 + nz * 0.012);
}

/** The pieces of one part as one non-indexed geometry with the painted light in its `light` attribute. */
function lit(pieces: THREE.BufferGeometry[], tall: number): THREE.BufferGeometry {
  const flat = pieces.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = flat.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
  const positions = new Float32Array(count * 3), light = new Float32Array(count * 3);
  const colour = new THREE.Color();
  let at = 0;
  for (const g of flat) {
    const position = g.getAttribute('position');
    for (let i = 0; i < position.count; i++, at++) {
      positions.set([position.getX(i), position.getY(i), position.getZ(i)], at * 3);
      paintedLight(position.getY(i), tall, colour);
      light.set([colour.r, colour.g, colour.b], at * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('light', new THREE.BufferAttribute(light, 3));
  geometry.computeVertexNormals();
  return geometry;
}
