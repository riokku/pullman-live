import * as THREE from 'three';
import { box, offsetOutline, paintedLight, profileSlab, roundedOutline, roundedSlab, sideShape } from './vehicleKit';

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
  /** A taxi's lit sign on the roof and a band of checks along each side. */
  taxi?: boolean;
  /**
   * The cabin is open inside, with seats, so the driver and a passenger show through its glass
   * (the cars you drive: see `drive/riders.ts`). The traffic's cabins are solid.
   */
  open?: boolean;
}

/**
 * Where the people sit in a car you drive, in its own space: each one's hips (the middle of the
 * seat), the middle of the steering wheel, and how big the people are (a grown-up is 1).
 */
export interface Seats {
  driver: [x: number, y: number, z: number];
  /** Behind the front passenger seat in a car with a back seat, beside the driver in a pickup; none on the tractor. */
  passenger: [x: number, y: number, z: number] | null;
  wheel: [x: number, y: number, z: number];
  size: number;
}

/** How big the people in a car are: a little smaller than the walkers, so their heads clear the roof. */
const RIDER_SIZE = 0.9;
/** Hips this far under the top of the body, so a rider's shoulders and head show above it. */
const HIPS_UNDER_BELT = 0.36;

/**
 * Where the people sit in a car built from `spec`: the driver on the left (+x), as in America,
 * under the front of the roof, with the wheel in front of them.
 */
export function seatsOf(spec: CarSpec): Seats {
  const [, top, backTop] = spec.cabin;
  const hip = spec.belt - HIPS_UNDER_BELT;
  const z = top[0] - 0.45, x = cabinWidth(spec) / 4;
  const backSeat = top[0] - backTop[0] > 1.1;
  return {
    driver: [x, hip, z],
    passenger: [-x, hip, backSeat ? Math.max(z - 0.85, backTop[0] + 0.05) : z],
    wheel: [x, spec.belt + 0.07, z + 0.4],
    size: RIDER_SIZE,
  };
}

/** The tractor's driver sits in the middle of its cab, high up; there's no room for anyone else. */
export const TRACTOR_SEATS: Seats = { driver: [0, 1.42, -0.8], passenger: null, wheel: [0, 1.8, -0.4], size: RIDER_SIZE };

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
  sign: '#fff1c9',
  check_dark: '#2b2b30',
  check_light: '#f4eedc',
  chassis: '#3f434c',
  roof: '#f4eedc',
  interior: '#3a3d45',
  seat: '#6b4a3a',
};

/** The three looks of the made-up traffic. */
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

/**
 * The cars you drive in drive mode (`drive/carModels.ts`), a little bigger than the traffic so
 * they stand out from it. The tractor is built on its own (`buildTractor`).
 */
export const DRIVE_CARS = {
  taxi: {
    name: 'taxi', paint: '#f2b632', length: 5.0, width: 2.1, belt: 0.95,
    cabin: [[0.95, 0.95], [0.2, 1.6], [-1.0, 1.6], [-1.65, 0.95]],
    pillar: -0.4, wheel: 0.46, axles: [1.55, -1.55], taxi: true, open: true,
  },
  hatchback: {
    name: 'hatchback', paint: '#2a9d8f', length: 4.0, width: 1.95, belt: 0.95,
    cabin: [[0.55, 0.95], [-0.15, 1.62], [-1.65, 1.62], [-1.95, 0.95]],
    pillar: -0.85, wheel: 0.44, axles: [1.22, -1.3], open: true,
  },
  pickup: {
    name: 'pickup', paint: '#b8402f', length: 5.6, width: 2.2, belt: 1.2,
    cabin: [[1.1, 1.2], [0.55, 1.95], [-0.35, 1.95], [-0.45, 1.2]],
    pillar: 0.1, wheel: 0.54, axles: [1.8, -1.85], bed: -0.6, open: true,
  },
} satisfies Record<string, CarSpec>;

/** How wide a car's cabin is: a little narrower than its body. */
export function cabinWidth(spec: CarSpec): number {
  return spec.width - 0.18;
}

/** The middle and size of a car's side window (z along the car, y up), inside the cabin's outline. */
export function sideWindow(spec: CarSpec): [number, number][] {
  return offsetOutline(spec.cabin, -0.1).map(([z, y]) => [z, Math.max(y, spec.belt + 0.06)] as [number, number]);
}

/** A car's parts as they are added, each part's pieces kept together until the car is put together. */
class Parts {
  private readonly parts = new Map<string, THREE.BufferGeometry[]>();
  add(part: string, geometry: THREE.BufferGeometry): void {
    const list = this.parts.get(part) ?? [];
    list.push(geometry);
    this.parts.set(part, list);
  }
  /** One mesh a part, named `${name}_${part}`, coloured from `colours`, with the painted light up to `tall`. */
  group(name: string, colours: Record<string, string>, tall: number): THREE.Group {
    const car = new THREE.Group();
    car.name = name;
    for (const [part, pieces] of this.parts) {
      car.add(new THREE.Mesh(lit(pieces, tall), new THREE.MeshStandardMaterial({ name: `${name}_${part}`, color: colours[part] })));
    }
    return car;
  }
}

/** Builds a car as a group of named parts (see `CarSpec`). */
export function buildCar(spec: CarSpec): THREE.Group {
  const { name, length, width, belt, cabin, wheel, axles } = spec;
  const front = length / 2, back = -length / 2;
  const half = width / 2;
  const tall = Math.max(...cabin.map(([, y]) => y));
  const parts = new Parts();
  const add = (part: string, geometry: THREE.BufferGeometry) => parts.add(part, geometry);
  const colours: Record<string, string> = { ...COLOURS, paint: spec.paint };

  // The body up to the belt, rounded at the ends; the cabin on top, a little narrower, with soft corners.
  add('paint', roundedSlab(back, front, 0.3, belt, width, { topFront: 0.3, topBack: 0.26, bottomFront: 0.22, bottomBack: 0.22 }));
  const across = cabinWidth(spec);
  if (spec.open) openCabin(spec, add);
  else add('paint', profileSlab(cabin, across, 0.16));

  // Glass: the windscreen and back window along the cabin's sloping ends, and a window each side split by a pillar.
  const [windscreenFoot, windscreenTop, backTop, backFoot] = cabin;
  add('glass', pane(windscreenFoot, windscreenTop, across - 0.3));
  add('glass', pane(backTop, backFoot, across - 0.34));
  const window = sideWindow(spec);
  for (const side of [1, -1]) {
    add('glass', sideShape(window, side * (across / 2 + 0.012)));
    add('paint', box(0.04, tall - belt - 0.08, 0.14, side * (across / 2 + 0.02), belt, spec.pillar));
    // A chunky mirror by the bottom of the windscreen, sitting on the body's shoulder against the cabin.
    add('paint', box(0.2, 0.16, 0.1, side * (across / 2 + 0.09), belt - 0.02, windscreenFoot[0] - 0.12));
  }

  // A taxi's sign on the roof, and a band of checks along each side between the wheels.
  if (spec.taxi) {
    const roofMiddle = (windscreenTop[0] + backTop[0]) / 2;
    add('sign', roundedSlab(roofMiddle - 0.17, roofMiddle + 0.17, tall - 0.02, tall + 0.26, 0.74, { topFront: 0.08, topBack: 0.08, bottomFront: 0, bottomBack: 0 }));
    const from = axles[1] + wheel + 0.2, to = axles[0] - wheel - 0.2;
    const count = 2 * Math.round((to - from) / 0.24);
    const square = (to - from) / count, top = belt - 0.1;
    for (const side of [1, -1]) {
      add('check_dark', box(0.02, square * 2, to - from, side * (half + 0.005), top - square * 2, (from + to) / 2));
      for (let i = 0; i < count; i++) {
        const row = i % 2;
        add('check_light', new THREE.PlaneGeometry(square, square).rotateY((side * Math.PI) / 2)
          .translate(side * (half + 0.017), top - square * (row + 0.5), from + square * (i + 0.5)));
      }
    }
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

  return parts.group(name, colours, tall);
}

/**
 * The tractor you can drive: a narrow red bonnet with an exhaust stack, a glass cab with a cream
 * roof between big back wheels under their mudguards, and small front wheels. Built like the cars,
 * facing +z with the left side towards +x.
 */
export function buildTractor(): THREE.Group {
  const parts = new Parts();
  const add = (part: string, geometry: THREE.BufferGeometry) => parts.add(part, geometry);
  const tall = 2.5;

  // A dark frame along the middle, the bonnet on it and a grille with two round lamps at the front.
  add('chassis', box(0.8, 0.42, 3.1, 0, 0.36, 0.15));
  add('paint', roundedSlab(0.05, 1.85, 0.72, 1.42, 0.92, { topFront: 0.26, topBack: 0.05, bottomFront: 0.08, bottomBack: 0 }));
  add('grille', box(0.6, 0.46, 0.04, 0, 0.82, 1.86));
  for (const side of [1, -1]) {
    add('lamp', new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10).rotateX(Math.PI / 2).translate(side * 0.3, 1.18, 1.88));
  }
  add('chassis', new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8).translate(0.3, 1.75, 1.2));
  add('chassis', new THREE.CylinderGeometry(0.1, 0.07, 0.1, 8).translate(0.3, 2.18, 1.2));

  // The cab: a red floor, corner posts, glass all round (a red panel under the front glass) and a cream roof.
  add('paint', box(1.2, 0.2, 1.6, 0, 0.92, -0.7));
  add('paint', box(1.04, 0.45, 0.06, 0, 1.12, 0.03));
  for (const x of [0.55, -0.55]) for (const z of [0.02, -1.42]) add('paint', box(0.09, 1.3, 0.09, x, 1.08, z));
  add('glass', box(1.02, 0.78, 0.03, 0, 1.56, 0.02));
  add('glass', box(1.02, 1.24, 0.03, 0, 1.1, -1.42));
  for (const side of [1, -1]) add('glass', box(0.03, 1.24, 1.38, side * 0.55, 1.1, -0.7));
  add('roof', roundedSlab(-1.6, 0.2, 2.36, 2.5, 1.36, { topFront: 0.07, topBack: 0.07, bottomFront: 0, bottomBack: 0 }));
  // The driver's seat in the middle of the cab.
  add('seat', box(0.5, 0.1, 0.42, 0, 1.3, -0.86));
  add('seat', box(0.5, 0.48, 0.08, 0, 1.36, -1.1));

  // A bar across the back with the tail lamps.
  add('chassis', box(1.1, 0.24, 0.12, 0, 0.88, -1.5));
  for (const side of [1, -1]) add('tail', box(0.18, 0.14, 0.05, side * 0.42, 0.93, -1.565));

  // Big back wheels under red mudguards, small front wheels, all with yellow hubs.
  const wheels: [radius: number, width: number, x: number, z: number][] = [[0.85, 0.5, 0.86, -0.75], [0.48, 0.3, 0.72, 1.3]];
  for (const [radius, across, x, z] of wheels) {
    const axleY = radius * Math.cos(Math.PI / 14);
    for (const side of [1, -1]) {
      add('tyre', new THREE.CylinderGeometry(radius, radius, across, 14).rotateZ(Math.PI / 2).translate(side * x, axleY, z));
      add('hub', new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, 0.04, 10).rotateZ(Math.PI / 2).translate(side * (x + across / 2 + 0.02), axleY, z));
    }
  }
  // A curved mudguard over each back wheel, from just in front of it round over the top to behind it.
  const [backRadius, backWidth, backX, backZ] = wheels[0];
  const guard = new THREE.Shape()
    .absarc(0, 0, backRadius + 0.14, Math.PI * 0.12, Math.PI * 0.9, false)
    .absarc(0, 0, backRadius + 0.03, Math.PI * 0.9, Math.PI * 0.12, true);
  const guardWidth = backWidth + 0.06;
  for (const side of [1, -1]) {
    const mudguard = new THREE.ExtrudeGeometry(guard, { depth: guardWidth, bevelEnabled: false, curveSegments: 10 });
    add('paint', mudguard.rotateY(-Math.PI / 2).translate(side * backX + guardWidth / 2, backRadius * Math.cos(Math.PI / 14), backZ));
  }

  return parts.group('tractor', { ...COLOURS, paint: '#c8372d', hub: '#e0b13a' }, tall);
}

/** How thick an open cabin's walls, roof and window frames are (metres). */
const WALL = 0.06;

/**
 * An open cabin (see `CarSpec.open`): thin side walls with the windows cut out, a roof, a frame
 * round the windscreen and back window, and inside a dark floor, a dashboard and the seats.
 */
function openCabin(spec: CarSpec, add: (part: string, geometry: THREE.BufferGeometry) => void): void {
  const across = cabinWidth(spec);
  const [foot, top, backTop, backFoot] = spec.cabin;
  const tall = top[1];
  const outline = roundedOutline(spec.cabin, 0.08);
  outline.holes.push(new THREE.Path(sideWindow(spec).map(([z, y]) => new THREE.Vector2(z, y))));
  for (const side of [1, -1]) {
    // Drawn along the car (z) and up (y), then turned so it's pushed in across the car from its side.
    const wall = new THREE.ExtrudeGeometry(outline, { depth: WALL, bevelEnabled: false, curveSegments: 3 }).rotateY(-Math.PI / 2);
    add('paint', wall.translate(side > 0 ? across / 2 : -across / 2 + WALL, 0, 0));
  }
  add('paint', roundedSlab(backTop[0] - 0.03, top[0] + 0.03, tall - 0.1, tall, across, { topFront: 0.08, topBack: 0.08, bottomFront: 0, bottomBack: 0 }));
  for (const [a, b, glass] of [[foot, top, across - 0.3], [backTop, backFoot, across - 0.34]] as const) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const edge = (across - glass) / 2 + 0.02;
    for (const side of [1, -1]) add('paint', strip(a, b, 0, length, edge, (side * (across - edge)) / 2));
    add('paint', strip(a, b, 0, 0.14, across, 0));
    add('paint', strip(a, b, length - 0.14, length, across, 0));
  }
  const inside = across - 2 * WALL;
  add('interior', box(inside, 0.02, foot[0] - backFoot[0] - 0.1, 0, spec.belt, (foot[0] + backFoot[0]) / 2));
  add('interior', box(inside, 0.1, 0.3, 0, spec.belt, foot[0] - 0.3));
  const seats = seatsOf(spec);
  const [dx, , dz] = seats.driver;
  for (const x of [dx, -dx]) add('seat', box(0.46, 0.34, 0.1, x, spec.belt - 0.02, dz - 0.2));
  if (seats.passenger && seats.passenger[2] < dz) add('seat', box(inside - 0.1, 0.3, 0.1, 0, spec.belt - 0.02, seats.passenger[2] - 0.2));
}

/** A thin strip of frame lying along the cabin edge from `a` to `b` (z, y), from `from` to `to` metres along it, `width` across, centred at `x`, just inside the edge. */
function strip(a: readonly [number, number], b: readonly [number, number], from: number, to: number, width: number, x: number): THREE.BufferGeometry {
  const dz = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dz, dy);
  const nz = dy / length, ny = -dz / length;
  const mid = (from + to) / 2 / length;
  return new THREE.BoxGeometry(width, WALL, to - from)
    .rotateX(-Math.atan2(dy, dz))
    .translate(x, a[1] + dy * mid - ny * WALL / 2, a[0] + dz * mid - nz * WALL / 2);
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
