import * as THREE from 'three';
import { carBody, type BodyDetail, type BodyShape } from './carBody';
import { glazed, roundCorners, Skin, smoothed, softBox, turned, type Point } from './carSurfaces';
import { box, paintedLight, roundedSlab } from './vehicleKit';

/**
 * The storybook cars, built in code (docs/storybook-style.md: "a little rounder and shorter,
 * with big wheels and chunky bumpers, like toys"; decision 0026). Each car is a group of parts
 * whose material names say what they are, the same way the Blender cars' did, so the traffic
 * (`trafficCars.ts`) reads them the same: `_paint` takes the car's own colour, `_tyre` and `_hub`
 * are the wheels, `_lamp` the headlamps and `_tail` the tail lamps. Every part carries the painted
 * light (warm on top, cool and darker towards the sills) in a `light` attribute, one colour a
 * corner, and how dusty it is there in `dust` (0 to 1, a touch low down). Curved metal shades
 * smoothly and panels meet at crisp edges (`carSurfaces.ts`, decision 0196).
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
  trim: '#cfcabd',
  seal: '#23262c',
};

/** Road dust, laid thinly over the lowest part of a car. */
export const DUST = new THREE.Color('#b9a27c');

/** How finely a car is drawn: close up, or simply, for the traffic far off (see `carDetail.ts`). */
export interface Detail extends BodyDetail {
  /** Steps round each corner of a window, and round each corner of the roof. */
  corner: number;
  roof: number;
  wheel: number;
  /** Small things: seams, handles, trim and the depth of the window frames. */
  small: boolean;
}
export const NEAR: Detail = { arch: 7, ends: [0, 38, 72], section: 'fine', corner: 2, roof: 3, wheel: 14, small: true };
const FAR: Detail = { arch: 4, ends: [0, 72], section: 'coarse', corner: 0, roof: 1, wheel: 8, small: false };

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

/** How far a cabin's sides lean in for every metre up, and how round its corner pillars are (metres). */
const LEAN = 0.1;
const PILLAR = 0.07;
/** The glass stops this far under the top of the roof, where the roof's edge starts. */
const ROOF = 0.13;
/** How far the glass is set into its frame (metres). */
const GLASS_IN = 0.025;

/** A car's cabin as its panels need it: how far along the windscreen and back window are at a height, and half its width there. */
function cabinShape(spec: CarSpec) {
  const [foot, top, backTop, backFoot] = spec.cabin;
  const along = (a: [number, number], b: [number, number], y: number) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  return {
    front: (y: number) => along(foot, top, y),
    back: (y: number) => along(backFoot, backTop, y),
    half: (y: number) => cabinWidth(spec) / 2 - LEAN * (y - spec.belt),
    /** The bottom and top of the windows, and the bottom of the roof. */
    sill: spec.belt + 0.07,
    lintel: top[1] - ROOF - 0.02,
    eave: top[1] - ROOF,
  };
}

/** A pane of a car's glass, for its cracks: the middle, its size, and how far it leans in for every metre up. */
export interface GlassPane { x: number; y: number; z: number; w: number; h: number; lean: number }

/** Where a car's glass is: the windscreen, the back window and the front door's window on the left (the right's is its mirror image). */
export function glassPanes(spec: CarSpec): { front: GlassPane; back: GlassPane; left: GlassPane } {
  const { front, back, half, sill, lintel } = cabinShape(spec);
  const y = (sill + lintel) / 2, h = lintel - sill;
  const w = 2 * (half(lintel) - PILLAR - 0.05);
  const [ahead, behind] = doorWindow(spec, y);
  return {
    front: { x: 0, y, z: front(y) - GLASS_IN, w, h, lean: (front(y) - front(y + 1)) },
    back: { x: 0, y, z: back(y) + GLASS_IN, w, h, lean: (back(y + 1) - back(y)) },
    left: { x: half(y) - GLASS_IN, y, z: (ahead + behind) / 2, w: ahead - behind, h, lean: LEAN },
  };
}

/** The front and back edges of the front door's window at height `y`, along the car. */
function doorWindow(spec: CarSpec, y: number): [number, number] {
  return [cabinShape(spec).front(y) - 0.15, spec.pillar + 0.05];
}

/** One piece of a part: its shape, and how much darker than the rest of its part it's painted. */
export interface Piece { geometry: THREE.BufferGeometry; shade: number }

/** The parts that turn as the car goes, so they're painted the same all round. */
const WHEEL = /^(tyre|hub)$/;

/** A car's parts as they are added, each part's pieces kept together until the car is put together. */
class Parts {
  private readonly parts = new Map<string, Piece[]>();
  /** Adds a piece to a part, drawn darker with a `shade` below 1 (so a seam is a darker stroke of the car's own paint). */
  add(part: string, geometry: THREE.BufferGeometry, shade = 1): void {
    const list = this.parts.get(part) ?? [];
    list.push({ geometry, shade });
    this.parts.set(part, list);
  }
  /** One mesh a part, named `${name}_${part}`, coloured from `colours`, with the painted light up to `tall`. */
  group(name: string, colours: Record<string, string>, tall: number): THREE.Group {
    const car = new THREE.Group();
    car.name = name;
    for (const [part, pieces] of this.parts) {
      car.add(new THREE.Mesh(lit(pieces, tall, WHEEL.test(part)), new THREE.MeshStandardMaterial({ name: `${name}_${part}`, color: colours[part] })));
    }
    return car;
  }
}

/**
 * Builds a car as a group of named parts (see `CarSpec`), close up or `'far'`: the same size,
 * colours, wheels and lamps in about a quarter of the triangles.
 */
export function buildCar(spec: CarSpec, distance: 'near' | 'far' = 'near'): THREE.Group {
  const { name, length, width, cabin, wheel, axles } = spec;
  const detail = distance === 'far' ? FAR : spec.open ? { ...NEAR, wheel: 16 } : NEAR;
  const front = length / 2, back = -length / 2, half = width / 2;
  const tall = cabin[1][1];
  const parts = new Parts();
  const add: Add = (part, geometry, shade) => parts.add(part, geometry, shade);

  const axleY = wheel * Math.cos(Math.PI / 12);
  const body = carBody(spec, axleY, detail);
  add('paint', body.shell);
  add('chassis', body.under, 0.6);
  add('arch', body.wells);
  if (body.bed) add('bed', body.bed);
  addCabin(spec, detail, add);
  addEnds(spec, detail, body.shape, add);
  if (spec.taxi) addTaxiSigns(spec, detail, body.shape, add);
  if (detail.small) {
    add('paint', body.lips, 0.93);
    addDoorsAndTrim(spec, body.shape, add);
  }

  // Big wheels with cream hubcaps; the tyres stand a little proud of the body.
  for (const z of axles) for (const side of [1, -1]) addWheel(wheel, 0.32, [side * (half - 0.12), axleY, z], side, detail, add, spec.open);

  // Chunky bumpers wrapped round each end.
  const archFront = axles[0] + body.shape.archRadius, archBack = -(axles[1] - body.shape.archRadius);
  add('bumper', bumper(half + 0.03, front + (detail.small ? 0.1 : 0.12), Math.min(0.34, front - archFront - 0.04), 1, detail, spec.open));
  add('bumper', bumper(half + 0.03, front + 0.12, Math.min(0.34, -back - archBack - 0.04), -1, detail, spec.open));

  return parts.group(name, { ...COLOURS, paint: spec.paint }, tall);
}

/** Adds a piece to one of a car's parts (see `Parts.add`). */
type Add = (part: string, geometry: THREE.BufferGeometry, shade?: number) => void;

/**
 * A round tyre `across` wide and its domed hubcap, turned about an axle at `at`, facing out towards
 * `side`. A `whole` one has an inside face too, for wheels seen from behind as they steer.
 */
export function addWheel(radius: number, across: number, at: Point, side: number, detail: Detail, add: Add, whole = false): void {
  const out = across / 2, rim = radius * 0.6;
  if (!detail.small) {
    add('tyre', turned([[-out, radius], [out, radius], [out, 0]], detail.wheel, at, 'x', side));
    add('hub', turned([[out + 0.015, rim], [out + 0.035, 0]], detail.wheel, at, 'x', side));
    return;
  }
  // The tyre's inside if it needs one, its tread, outer shoulder and wall, down to a dip where the rim starts.
  add('tyre', turned([...(whole ? [[-out * 0.7, 0], [-out, rim], [-out, radius * 0.9]] as const : []), [-out * 0.6, radius], [out * 0.6, radius], [out, radius * 0.86], [out - 0.01, rim]], detail.wheel, at, 'x', side, 60));
  // A rolled rim, a dish, and a domed cap standing out of it.
  add('hub', turned([[out - 0.03, rim * 1.04], [out + 0.02, rim * 0.9]], detail.wheel, at, 'x', side));
  add('hub', turned([[out + 0.02, rim * 0.9], [out + 0.004, rim * 0.56]], detail.wheel, at, 'x', side), 0.66);
  add('hub', turned([[out + 0.004, rim * 0.56], [out + 0.035, 0]], detail.wheel, at, 'x', side));
}

/**
 * A chunky bumper round one end (`end` 1 the front, -1 the back): its face `reach` metres from the
 * car's middle, wrapping `wrap` metres back along each side. One that `dents` is in shorter pieces
 * across the front.
 */
function bumper(half: number, reach: number, wrap: number, end: 1 | -1, detail: Detail, dents = false): THREE.BufferGeometry {
  const round = Math.min(0.24, wrap);
  // Seen from above: along one side, round the corner and across to the middle; then the same mirrored.
  const steps = detail.small ? 3 : 1;
  const quarter: { x: number; z: number; nx: number; nz: number }[] = [{ x: half, z: reach - wrap - 0.1, nx: 1, nz: 0 }];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * (Math.PI / 2), nx = Math.cos(angle), nz = Math.sin(angle);
    quarter.push({ x: half - round + round * nx, z: reach - 0.02 - round + round * nz, nx, nz });
  }
  if (dents) {
    const corner = quarter[quarter.length - 1];
    for (const t of [1 / 3, 2 / 3]) quarter.push({ x: corner.x * (1 - t), z: corner.z + (reach - corner.z) * t, nx: 0, nz: 1 });
  }
  const path = [...quarter, { x: 0, z: reach, nx: 0, nz: 1 }, ...quarter.slice().reverse().map((p) => ({ ...p, x: -p.x, nx: -p.nx }))];
  // Its rounded face from top to bottom: (how far in from the outside, how high).
  const face: [number, number][] = detail.small
    ? [[0.17, 0.51], [0.045, 0.52], [0, 0.45], [0, 0.32], [0.05, 0.24]]
    : [[0.17, 0.52], [0, 0.5], [0, 0.26]];
  const rows = path.map(({ x, z, nx, nz }) => face.map(([inset, y]): Point => [x - nx * inset, y, end * (z - nz * inset)]));
  const skin = new Skin();
  for (let i = 0; i + 1 < rows.length; i++) {
    const p = path[i], q = path[i + 1];
    skin.band(rows[i], rows[i + 1], [((p.x + q.x) / 2) - (p.nx + q.nx) * 0.1, 0.38, end * ((p.z + q.z) / 2 - (p.nz + q.nz) * 0.1)]);
  }
  for (const row of [rows[0], rows[rows.length - 1]]) skin.fill(row, [row[0][0], 0.38, row[0][2] + end]);
  return skin.geometry(65);
}

/** The lamps, grille and number plates. */
function addEnds(spec: CarSpec, detail: Detail, shape: BodyShape, add: Add): void {
  const { length, width, belt } = spec;
  const front = length / 2, back = -length / 2, half = width / 2;
  const segments = detail.small ? 12 : 6;
  for (const side of [1, -1]) {
    // A round headlamp in a painted pod with a bright rim, its glass domed.
    const at: Point = [side * (half - 0.3), belt - 0.2, front];
    if (detail.small) {
      add('paint', turned([[-0.34, 0.135], [-0.03, 0.16], [0.0, 0.158]], segments, at, 'z', 1));
      add('trim', turned([[0.0, 0.158], [0.025, 0.146], [0.012, 0.122]], segments, at, 'z', 1, 60));
      add('lamp', turned([[0.012, 0.124], [0.032, 0.08], [0.04, 0]], segments, at, 'z', 1, 70));
    } else {
      add('paint', turned([[-0.3, 0.16], [0.02, 0.16]], segments, at, 'z', 1));
      add('lamp', turned([[0.02, 0.16], [0.04, 0]], segments, at, 'z', 1));
    }
    const tail: Point = [side * (half - 0.22), belt - 0.36, back + 0.04];
    if (detail.small) {
      add('trim', box(0.24, 0.3, 0.12, tail[0], tail[1] - 0.02, tail[2] + 0.006));
      add('tail', softBox(0.19, 0.25, 0.14, tail[0], tail[1] + 0.005, tail[2], 0.045));
    } else {
      add('tail', box(0.23, 0.29, 0.06, tail[0], tail[1] - 0.015, tail[2] - 0.03));
    }
  }
  // A smiling grille: a bright rim round a dark mouth with bars across it.
  const wide = width * 0.38, high = shape.noseTop - 0.6, low = 0.55;
  if (!detail.small) {
    add('grille', box(wide, high, 0.04, 0, low, front));
    add('plate', box(0.42, 0.13, 0.04, 0, 0.58, back - 0.01));
    return;
  }
  add('trim', softBox(wide + 0.07, high + 0.07, 0.08, 0, low - 0.035, front - 0.02, 0.035));
  add('grille', softBox(wide, high, 0.03, 0, low, front + 0.015, 0.012));
  const bars = Math.max(2, Math.round(high / 0.05));
  for (let i = 1; i < bars; i++) add('trim', dash(wide - 0.03, 0.02, [0, low + (high * i) / bars, front + 0.034], 1));
  // Cream number plates with a painted scribble, not real letters.
  for (const [z, y, end] of [[back - 0.012, 0.58, -1], [front + 0.105, 0.32, 1]] as const) {
    add('plate', box(0.42, 0.14, 0.03, 0, y, z));
    for (const [x, w] of [[-0.13, 0.07], [-0.05, 0.05], [0.05, 0.08], [0.14, 0.05]]) add('grille', dash(w, 0.06, [x, y + 0.07, z + end * 0.0165], end));
  }
}

/** A flat dab of paint `w` by `h`, facing along the car towards `end`. */
export function dash(w: number, h: number, [x, y, z]: Point, end: number): THREE.BufferGeometry {
  const skin = new Skin();
  skin.quad([x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], [x, y, z - end]);
  return skin.geometry();
}

/** The seams round the doors, bonnet and boot, the handles, mirrors, wipers and fuel cap. */
function addDoorsAndTrim(spec: CarSpec, shape: BodyShape, add: Add): void {
  const { belt, cabin } = spec;
  const cabinSides = cabinShape(spec);
  for (const seam of shape.seams) add('paint', shape.seamOn(seam), 0.42);
  for (const side of [1, -1]) {
    // A handle at the back of each door, just under the windows.
    for (const z of shape.doors.slice(1)) add('trim', box(0.05, 0.035, 0.17, side * (shape.sideAt(belt - 0.17, z + 0.16) + 0.012), belt - 0.19, z + 0.16));
    // A round mirror on a stalk at the foot of the windscreen, its glass looking back.
    const x = side * (cabinWidth(spec) / 2 + 0.09), z = cabin[0][0] - 0.12;
    add('paint', softBox(0.2, 0.15, 0.11, x, belt + 0.02, z, 0.045));
    add('trim', dash(0.13, 0.09, [x + side * 0.005, belt + 0.095, z - 0.057], -1), 0.8);
    add('paint', box(0.1, 0.05, 0.05, side * (cabinWidth(spec) / 2 + 0.01), belt - 0.02, z), 0.8);
  }
  // Two wipers resting on the bottom of the windscreen.
  const y0 = cabinSides.sill, z = (y: number) => cabinSides.front(y) + 0.004;
  for (const x of [0.36, -0.16]) {
    const skin = new Skin(), y1 = y0 + 0.09;
    skin.quad([x, y0 - 0.02, z(y0 - 0.02)], [x, y0 + 0.004, z(y0 + 0.004)], [x - 0.4, y1 + 0.012, z(y1 + 0.012)], [x - 0.4, y1 - 0.006, z(y1 - 0.006)], [x, y0, -9]);
    add('seal', skin.geometry());
  }
  // A fuel cap behind the doors, on the right, where there's room for one.
  const capZ = shape.doors[shape.doors.length - 1] - 0.14;
  if (capZ < spec.axles[1] + shape.archRadius + 0.15) return;
  const capY = belt - 0.2, capX = shape.sideAt(capY, capZ);
  add('paint', turned([[0, 0.075], [0.012, 0.065], [0.014, 0]], 8, [-capX, capY, capZ], 'x', -1), 0.8);
}

/** A taxi's sign on the roof, and a band of checks along each side between the wheels. */
function addTaxiSigns(spec: CarSpec, detail: Detail, shape: BodyShape, add: Add): void {
  const { belt, axles, cabin } = spec, tall = cabin[1][1];
  const roofMiddle = (cabin[1][0] + cabin[2][0]) / 2;
  add('sign', softBox(0.74, 0.28, 0.34, 0, tall - 0.02, roofMiddle, 0.08));
  add('seal', softBox(0.82, 0.05, 0.4, 0, tall - 0.02, roofMiddle, 0.02));
  const from = axles[1] + shape.archRadius + 0.13, to = axles[0] - shape.archRadius - 0.13;
  const count = 2 * Math.round((to - from) / (detail.small ? 0.24 : 0.5));
  const square = (to - from) / count, high = Math.min(square, 0.13), top = belt - 0.24;
  for (const side of [1, -1]) {
    const tiles = { check_dark: new Skin(), check_light: new Skin() };
    for (let i = 0; i < count; i++) for (const row of [0, 1]) {
      const z = from + square * i, y = top - high * row;
      const at = (dy: number, dz: number): Point => [side * (shape.sideAt(y - dy, z + dz) + 0.009), y - dy, z + dz];
      tiles[(i + row) % 2 ? 'check_dark' : 'check_light'].quad(at(0, 0), at(0, square), at(high, square), at(high, 0), [0, y, z]);
    }
    for (const [part, skin] of Object.entries(tiles)) add(part, skin.geometry());
  }
}

/**
 * The tractor you can drive: a narrow red bonnet with an exhaust stack, a glass cab with a cream
 * roof between big back wheels under their mudguards, and small front wheels. Built like the cars,
 * facing +z with the left side towards +x.
 */
export function buildTractor(): THREE.Group {
  const parts = new Parts();
  const add: Add = (part, geometry, shade) => parts.add(part, geometry, shade);
  const tall = 2.5;

  // A dark frame along the middle, and the rounded bonnet on it with louvres and a seam along each side.
  add('chassis', softBox(0.8, 0.42, 3.1, 0, 0.36, 0.15, 0.06));
  add('paint', smoothed(roundedSlab(0.05, 1.85, 0.72, 1.42, 0.92, { topFront: 0.3, topBack: 0.05, bottomFront: 0.1, bottomBack: 0 }), 50));
  for (const side of [1, -1]) {
    add('paint', box(0.012, 0.018, 1.45, side * 0.462, 1.2, 0.85), 0.45);
    for (let i = 0; i < 4; i++) add('grille', softBox(0.03, 0.2, 0.05, side * 0.46, 0.92, 0.5 + i * 0.16, 0.012));
  }
  // A grille with a bright rim and two round lamps at the front.
  add('trim', softBox(0.64, 0.46, 0.07, 0, 0.77, 1.845, 0.03));
  add('grille', softBox(0.55, 0.37, 0.04, 0, 0.815, 1.87, 0.015));
  for (let i = 0; i < 5; i++) add('trim', box(0.022, 0.34, 0.02, -0.2 + i * 0.1, 0.83, 1.885));
  for (const side of [1, -1]) {
    const at: Point = [side * 0.3, 1.2, 1.88];
    add('paint', turned([[-0.25, 0.1], [-0.03, 0.14], [0, 0.138]], 12, at, 'z', 1));
    add('trim', turned([[0, 0.138], [0.02, 0.128], [0.01, 0.106]], 12, at, 'z', 1, 60));
    add('lamp', turned([[0.01, 0.108], [0.028, 0.07], [0.034, 0]], 12, at, 'z', 1, 70));
  }
  // The exhaust stack, with a collar and a flared top.
  for (const [low, high, bottom, top] of [[1.38, 1.62, 0.085, 0.085], [1.6, 2.16, 0.06, 0.06], [2.13, 2.24, 0.065, 0.1]]) {
    add('chassis', smoothed(new THREE.CylinderGeometry(top, bottom, high - low, 10).translate(0.3, (low + high) / 2, 1.2), 50));
  }

  // The cab: a red floor, corner posts, glass all round (a red panel under the front glass) and a cream roof.
  add('paint', softBox(1.2, 0.2, 1.6, 0, 0.92, -0.7, 0.05));
  add('paint', softBox(1.06, 0.45, 0.07, 0, 1.12, 0.03, 0.02));
  for (const x of [0.55, -0.55]) for (const z of [0.02, -1.42]) add('paint', softBox(0.1, 1.3, 0.1, x, 1.08, z, 0.03));
  const cab: Point = [0, 1.7, -0.7];
  const glass = (u: number, v0: number, v1: number, place: (u: number, v: number) => Point) =>
    add('glass', glazed([[-u, v0], [u, v0], [u, v1], [-u, v1]], place, cab));
  glass(0.51, 1.56, 2.36, (u, v) => [u, v, 0.0375]);
  glass(0.51, 1.1, 2.36, (u, v) => [u, v, -1.4375]);
  for (const side of [1, -1]) glass(0.68, 1.1, 2.36, (u, v) => [side * 0.5625, v, -0.7 + u]);
  add('roof', softBox(1.38, 0.15, 1.82, 0, 2.35, -0.7, 0.06));
  // A bright rail round the bottom of the side windows, to hold on to getting in.
  for (const side of [1, -1]) add('trim', softBox(0.03, 0.45, 0.03, side * 0.6, 1.45, -0.02, 0.01));
  // The driver's seat in the middle of the cab.
  add('seat', softBox(0.5, 0.1, 0.42, 0, 1.3, -0.86, 0.04));
  add('seat', softBox(0.5, 0.48, 0.1, 0, 1.36, -1.11, 0.045));

  // A bar across the back with the tail lamps.
  add('chassis', softBox(1.1, 0.24, 0.12, 0, 0.88, -1.5, 0.03));
  for (const side of [1, -1]) add('tail', softBox(0.18, 0.14, 0.06, side * 0.42, 0.93, -1.56, 0.03));

  // Big back wheels under red mudguards, small front wheels, all with yellow hubs.
  const wheels: [radius: number, width: number, x: number, z: number][] = [[0.85, 0.5, 0.86, -0.75], [0.48, 0.3, 0.72, 1.3]];
  for (const [i, [radius, across, x, z]] of wheels.entries()) {
    const at = (side: number): Point => [side * x, radius * Math.cos(Math.PI / 14), z];
    for (const side of [1, -1]) {
      // The back tyres are a little smaller under chunky treads that reach out to their full size.
      addWheel(i === 0 ? radius - 0.045 : radius, across, at(side), side, { ...NEAR, wheel: i === 0 ? 20 : 16 }, add, true);
      if (i === 0) add('tyre', treads(radius, across, at(side), side));
    }
  }
  // A curved mudguard over each back wheel, from just in front of it round over the top to behind it.
  const [backRadius, backWidth, backX, backZ] = wheels[0];
  const guard = new THREE.Shape()
    .absarc(0, 0, backRadius + 0.14, Math.PI * 0.12, Math.PI * 0.9, false)
    .absarc(0, 0, backRadius + 0.03, Math.PI * 0.9, Math.PI * 0.12, true);
  const guardWidth = backWidth + 0.06;
  for (const side of [1, -1]) {
    const mudguard = new THREE.ExtrudeGeometry(guard, { depth: guardWidth - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 1, curveSegments: 10 });
    add('paint', smoothed(mudguard.rotateY(-Math.PI / 2).translate(side * backX + guardWidth / 2 - 0.02, backRadius * Math.cos(Math.PI / 14), backZ), 50));
  }

  return parts.group('tractor', { ...COLOURS, paint: '#c8372d', hub: '#e0b13a' }, tall);
}

/** Slanting bars round a tractor's tyre, reaching out to `radius`. */
function treads(radius: number, across: number, at: Point, side: number): THREE.BufferGeometry {
  const skin = new Skin(), count = 20;
  for (let i = 0; i < count; i++) {
    // Turn about, the bars lean in from one shoulder and then the other.
    const angle = (i / count) * Math.PI * 2, from = i % 2 ? 1 : -1;
    const spot = (out: number, turn: number, r: number): Point =>
      [at[0] + side * out, at[1] - Math.cos(angle + turn) * r, at[2] + Math.sin(angle + turn) * r];
    const edge = from * across * 0.49, inner = -from * across * 0.06, half = 0.045, slant = 0.13;
    const bar = (shoulder: number, tread: number) => [spot(edge, -half, shoulder), spot(edge, half, shoulder), spot(inner, half + slant, tread), spot(inner, -half + slant, tread)];
    const top = bar(radius * 0.93, radius), foot = bar(radius * 0.78, radius * 0.88), inside = radius * 0.88;
    const middle: Point = [at[0] + side * (edge + inner) / 2, at[1] - Math.cos(angle + slant / 2) * inside, at[2] + Math.sin(angle + slant / 2) * inside];
    skin.fill(top, middle);
    skin.band(top, foot, middle, true);
  }
  return skin.geometry(20);
}

/** How thick an open cabin's walls, roof and window frames are (metres). */
const WALL = 0.05;

/**
 * The cabin: windscreen, back window and two windows a side, set into rounded pillars under a
 * domed roof. An open one (see `CarSpec.open`) has thick walls, a ceiling and seats inside; the
 * traffic's windows are painted glass with nothing behind.
 */
function addCabin(spec: CarSpec, detail: Detail, add: Add): void {
  const { front, back, half, sill, lintel, eave } = cabinShape(spec);
  const tall = spec.cabin[1][1], foot = spec.belt - 0.05;
  const middle: Point = [0, (sill + lintel) / 2, (front(sill) + back(sill)) / 2];
  const frame = new Skin(), inner = new Skin(), reveal = new Skin();

  // Each side of the cabin: its outline and windows drawn flat (across, up), and how to stand them in place `depth` in from the outside.
  interface Wall { outline: [number, number][]; windows: [number, number][][]; place: (u: number, v: number, depth: number) => Point }
  const end = (along: (y: number) => number, into: number): Wall => {
    const edge = (y: number, by: number) => half(y) - by;
    return {
      outline: [[-edge(foot, PILLAR), foot], [edge(foot, PILLAR), foot], [edge(eave, PILLAR), eave], [-edge(eave, PILLAR), eave]],
      windows: [[[-edge(sill, PILLAR + 0.045), sill], [edge(sill, PILLAR + 0.045), sill], [edge(lintel, PILLAR + 0.045), lintel], [-edge(lintel, PILLAR + 0.045), lintel]]],
      place: (u, v, depth) => [u, v, along(v) + into * depth],
    };
  };
  const side = (out: number): Wall => ({
    outline: [[back(foot) + PILLAR, foot], [front(foot) - PILLAR, foot], [front(eave) - PILLAR, eave], [back(eave) + PILLAR, eave]],
    windows: [
      [[doorWindow(spec, sill)[1], sill], [doorWindow(spec, sill)[0], sill], [doorWindow(spec, lintel)[0], lintel], [doorWindow(spec, lintel)[1], lintel]],
      [[back(sill) + PILLAR + 0.07, sill], [spec.pillar - 0.05, sill], [spec.pillar - 0.05, lintel], [back(lintel) + PILLAR + 0.07, lintel]],
    ],
    place: (u, v, depth) => [out * (half(v) - depth), v, u],
  });
  for (const wall of [end(front, -1), end(back, 1), side(1), side(-1)]) {
    const windows = wall.windows.map((w) => roundCorners(w, 0.075, detail.corner));
    const flat = (points: readonly [number, number][]) => points.map(([u, v]) => new THREE.Vector2(u, v));
    const all = [...wall.outline, ...windows.flat()];
    for (const corners of THREE.ShapeUtils.triangulateShape(flat(wall.outline), windows.map(flat))) {
      const [p, q, r] = corners.map((i) => all[i]);
      frame.tri(wall.place(...p, 0), wall.place(...q, 0), wall.place(...r, 0), middle);
      if (!spec.open) continue;
      // The inside of the wall, facing in: away from a spot straight out through it.
      const [ox, oy, oz] = wall.place(...p, 0);
      inner.tri(wall.place(...p, WALL), wall.place(...q, WALL), wall.place(...r, WALL), [2 * ox - middle[0], oy, 2 * oz - middle[2]]);
    }
    for (const window of windows) {
      if (detail.small) {
        const depth = spec.open ? WALL : GLASS_IN;
        const cu = window.reduce((sum, [u]) => sum + u, 0) / window.length, cv = window.reduce((sum, [, v]) => sum + v, 0) / window.length;
        window.forEach((p, i) => {
          const q = window[(i + 1) % window.length];
          // Facing the middle of the window: away from the same spot mirrored through its edge.
          const mu = (p[0] + q[0]) / 2, mv = (p[1] + q[1]) / 2;
          reveal.quad(wall.place(...p, 0), wall.place(...q, 0), wall.place(...q, depth), wall.place(...p, depth), wall.place(2 * mu - cu, 2 * mv - cv, depth / 2));
        });
      }
      add('glass', glazed(window, (u, v) => wall.place(u, v, detail.small ? GLASS_IN : 0), middle, detail.small));
    }
  }

  // Rounded pillars joining the sides to the windscreen and back window.
  const turns = Array.from({ length: detail.roof + 1 }, (_, i) => (i / detail.roof) * (Math.PI / 2));
  for (const x of [1, -1]) {
    for (const [along, into] of [[front, -1], [back, 1]] as const) {
      const post = (y: number, depth: number) => turns.map((t): Point =>
        [x * (half(y) - PILLAR + (PILLAR - depth) * Math.cos(t)), y, along(y) + into * (PILLAR - (PILLAR - depth) * Math.sin(t))]);
      frame.band(post(foot, 0), post(eave, 0), middle);
      if (spec.open) inner.band(post(foot, WALL), post(eave, WALL), [x * 9, middle[1], middle[2] - into * 9]);
    }
  }
  add('paint', frame.geometry(40));
  if (detail.small) add('seal', reveal.geometry(60));

  // The roof: a rolled edge standing a little proud of the walls, then a soft dome.
  const ring = (y: number, out: number): Point[] => {
    const points: Point[] = [];
    const round = Math.max(PILLAR + out, 0.05);
    for (const [x, zEnd, dz] of [[1, front(eave), 1], [-1, front(eave), 1], [-1, back(eave), -1], [1, back(eave), -1]] as const) {
      const corner = turns.map((t): Point =>
        [x * (half(eave) + out - round + round * Math.cos(t)), y, zEnd + dz * (out - round + round * Math.sin(t))]);
      points.push(...(x * dz > 0 ? corner : corner.reverse()));
    }
    return points;
  };
  const rise = tall - eave;
  const rings = detail.small
    ? [ring(eave - 0.005, 0), ring(eave + rise * 0.1, 0.028), ring(eave + rise * 0.4, 0.024), ring(eave + rise * 0.78, -0.06), ring(tall, -0.27)]
    : [ring(eave, 0.02), ring(eave + rise * 0.5, 0.02), ring(tall, -0.18)];
  const roof = new Skin(), under: Point = [0, eave + rise * 0.4, middle[2]];
  for (let i = 0; i + 1 < rings.length; i++) roof.band(rings[i], rings[i + 1], under, true);
  roof.fill(rings[rings.length - 1], under);
  add('paint', roof.geometry(75));

  if (!spec.open) return;
  add('paint', inner.geometry(40), 0.8);
  const ceiling = new Skin();
  ceiling.fill(ring(eave, -0.01), [0, tall + 9, middle[2]]);
  add('interior', ceiling.geometry());
  addInside(spec, add);
}

/** Inside an open cabin: a dark floor, a padded dashboard and the seats, with headrests. */
function addInside(spec: CarSpec, add: Add): void {
  const inside = cabinWidth(spec) - 2 * WALL - 0.01;
  const foot = spec.cabin[0], backFoot = spec.cabin[3];
  const floor = new Skin(), from = backFoot[0] + 0.06, to = foot[0] - 0.06, y = spec.belt + 0.015;
  const edge = (i: number, side: number): Point => [side * (inside / 2 - 0.01), y, from + ((to - from) * i) / 5];
  for (let i = 0; i < 5; i++) floor.quad(edge(i, 1), edge(i + 1, 1), edge(i + 1, -1), edge(i, -1), [0, 0, 0]);
  add('interior', floor.geometry());
  add('interior', softBox(inside, 0.11, 0.32, 0, spec.belt, foot[0] - 0.25, 0.05));
  const seats = seatsOf(spec);
  const [dx, , dz] = seats.driver;
  for (const x of [dx, -dx]) {
    add('seat', softBox(0.46, 0.32, 0.12, x, spec.belt - 0.02, dz - 0.21, 0.05));
  }
  if (seats.passenger && seats.passenger[2] < dz) add('seat', softBox(inside - 0.1, 0.28, 0.12, 0, spec.belt - 0.02, seats.passenger[2] - 0.21, 0.05));
}

/** The darkest a car's paint gets, down at its sills, and how high up the shade reaches (metres). */
const SILL_SHADE = 0.8;
const SHADE_TOP = 0.85;
/** The most dust on a car, right at the bottom, and how high it reaches (metres). */
const MOST_DUST = 0.34;
const DUST_TOP = 0.62;

/**
 * The pieces of one part as one non-indexed geometry: each corner's painted light in `light`
 * (times the piece's shade and its own `tint`, if it has one), and how dusty it is in `dust`.
 */
export function lit(pieces: Piece[], tall: number, turns: boolean): THREE.BufferGeometry {
  const flat = pieces.map(({ geometry, shade }) => ({ shade, geometry: geometry.index ? geometry.toNonIndexed() : geometry }));
  const count = flat.reduce((sum, { geometry }) => sum + geometry.getAttribute('position').count, 0);
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3), light = new Float32Array(count * 3), dust = new Float32Array(count);
  const colour = new THREE.Color();
  let at = 0;
  for (const { geometry, shade } of flat) {
    const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal'), tint = geometry.getAttribute('tint');
    for (let i = 0; i < position.count; i++, at++) {
      const y = position.getY(i), z = position.getZ(i);
      positions.set([position.getX(i), y, z], at * 3);
      normals.set([normal.getX(i), normal.getY(i), normal.getZ(i)], at * 3);
      if (turns) {
        colour.setScalar(0.97 * shade);
        dust[at] = 0.1;
      } else {
        const low = 1 - THREE.MathUtils.smoothstep(y, 0.25, SHADE_TOP);
        // Lighter where it faces the sky, darker towards the sills.
        paintedLight(y, tall, colour).multiplyScalar(shade * (1 + 0.07 * normal.getY(i)) * (1 - (1 - SILL_SHADE) * low));
        dust[at] = MOST_DUST * (1 - THREE.MathUtils.smoothstep(y, 0.26, DUST_TOP)) * (0.8 + 0.2 * Math.sin(z * 5.3 + 1));
      }
      if (tint) colour.setRGB(colour.r * tint.getX(i), colour.g * tint.getY(i), colour.b * tint.getZ(i));
      light.set([colour.r, colour.g, colour.b], at * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('light', new THREE.BufferAttribute(light, 3));
  geometry.setAttribute('dust', new THREE.BufferAttribute(dust, 1));
  return geometry;
}
