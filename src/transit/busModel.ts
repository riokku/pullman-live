import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addWheel, dash, DUST, lit, NEAR, type Piece } from '../carKit';
import { glazed, roundCorners, Skin, softBox, turned, type Point } from '../carSurfaces';
import { box, paintedLight } from '../vehicleKit';
import type { SignPlace } from './busWrap';

/**
 * The bus, split in two: the livery (which wears the painting in `busWrap.ts`)
 * and the rest (windows, wheels, lamps, cream roof), coloured here. Both
 * face north (-z), like the map's buses, and both carry the painted light in
 * their vertex colours: warm on top, cool underneath (for the livery, as a
 * tint over the painting). The rest also carries how brightly each corner shines after dark, in `glow`,
 * how much of the painting lies over its windows, in `film`, and where its wheels' axles are, in `axle`.
 */
export interface BusShape {
  livery: THREE.BufferGeometry;
  rest: THREE.BufferGeometry;
}

/**
 * The storybook bus (docs/storybook-style.md: "a little rounder and shorter, with big wheels and
 * chunky bumpers, like toys"), built in code like the houses and shops (decision 0025), with the
 * storybook cars' curved surfaces, glass and wheels (decision 0201). It is about 10.7 m long with
 * its bumpers, 2.7 m wide and 3.3 m tall to its roof.
 */
export async function loadBusModel(design: BusDesign): Promise<BusShape> {
  return buildBus(design);
}

/** The buses' two paint designs: the older buses' cougar (`busWrap.ts`) and the newer ones' hills (`busHills.ts`). */
export type BusDesign = 'cougar' | 'hills';

/** What differs between them besides the painting: the wheels' colour, and which windows the painting runs over (by their place along the bus, front at +z). */
const DESIGNS: Record<BusDesign, { hub: string; films: (z: number) => boolean }> = {
  cougar: { hub: '#8c3a41', films: () => true },
  hills: { hub: '#c3c8cd', films: (z) => z < -3 },
};

/** Which design a bus wears, by its fleet number: the 25- buses are the newer, white ones (Chris's photo is of 25-323). */
export function designOf(label: string | undefined): BusDesign {
  return label?.startsWith('25-') ? 'hills' : 'cougar';
}

/**
 * How high the map's heading arrow lies over the bus: just above the flat of the roof (3.3 m), on
 * the front half, clear of the air conditioner on the back half, so it shows the bus's heading.
 */
export const ARROW_HEIGHT = 3.34;

/** Half the body's width at the bottom of its sides, how far its ends are from the middle there, and how round its upright corners are. */
const HALF = 1.33;
const END = 5;
const CORNER = 0.32;
/** The bottom of the sides, and the top, where the roof starts. */
const SILL = 0.42;
const EAVE = 2.55;
/** Where the axles are along the bus (built facing +z), the wheels' radius (big, like a toy's) and the openings' round them. */
const AXLES = [2.55, -2.9];
export const WHEEL = 0.66;
const ARCH = 0.74;
/** The wheels stand on a corner of their tread, so the axles are just their radius up. */
const AXLE_Y = WHEEL;
/** How many steps round each wheel opening and each upright corner. */
const ARCH_STEPS = 8;
const CORNER_STEPS = 4;

/** The windows' bottom and top, and how far the glass is set into the body. */
const WINDOW: [number, number] = [1.62, 2.4];
const GLASS_IN = 0.035;
/** The doors, on the kerb side (the bus's right, -x): one ahead of the front wheel, one in the middle. */
const FRONT_DOOR: [number, number] = [3.42, 4.52];
const BACK_DOOR: [number, number] = [-1.05, 0.05];
const DOOR: [number, number] = [0.5, 2.42];
/** How high the seams between the panels go, just under the windows. */
const SEAM_TOP = 1.5;
/** How much of the painting shows over the windows along the sides, and the riders behind them. */
const FILM = 0.45;

const COLOURS = {
  roof: '#fbf3e4',
  glass: '#2c5566',
  seal: '#23262c',
  bumper: '#3f434c',
  arch: '#1f2026',
  tyre: '#2b2b30',
  hub: '#8c3a41',
  trim: '#cfcabd',
  lamp: '#fff1c9',
  signal: '#e89a34',
  tail: '#c8372d',
  plate: '#f4eedc',
  rider: '#2b5464',
  film: '#2c5566',
};
/** (`film` is the glass the painting lies over.) */
type Part = keyof typeof COLOURS | 'livery';
type Add = (part: Part, geometry: THREE.BufferGeometry, shade?: number) => void;

/** Riders sit at these places along the bus, seen through the windows on both sides; the driver sits at the last, on the left. */
const RIDERS = [-3.95, -2.25, 0.7, 2.35];
const DRIVER = 3.72;

/** Where the route's sign goes, on its board over the windscreen, on the bus as it's drawn. */
export const SIGN: SignPlace = { y: 2.785, z: -(END - 0.06 * (EAVE - SILL) + 0.035 + 0.045), wide: 1.7, high: 0.26 };

/** The middles of the lamps' faces on the bus as it's drawn, facing north (-z), for the soft glows round them. */
export const BUS_LAMPS: { front: Point[]; back: Point[] } = {
  front: [[0.84, 1.03, -5.02], [-0.84, 1.03, -5.02]],
  back: [[0.87, 1.22, 5.05], [-0.87, 1.22, 5.05]],
};

/** Half the bus's width at a height, and how far its front (1) or back (-1) face is from the middle: it leans in a touch towards the roof. */
const halfAt = (y: number) => HALF - 0.035 * (Math.min(y, EAVE) - SILL);
const endAt = (end: number, y: number) => END - (end > 0 ? 0.06 : 0.02) * (Math.min(y, EAVE) - SILL);

/** A place on the way round the bus, seen from above: where its skin is there at a height, `out` metres proud of it. */
interface Spot { at: (y: number, out: number) => Point; side: number; z: number; x: number }

/** A spot on a side (1 the left, -1 the right), `z` along the bus. */
const onSide = (side: number, z: number): Spot => ({ at: (y, out) => [side * (halfAt(y) + out), y, z], side, z, x: side * HALF });
/** The spots round an upright corner, from the side to the end. */
const roundCorner = (side: number, end: number): Spot[] => Array.from({ length: CORNER_STEPS + 1 }, (_, i) => {
  const angle = (i / CORNER_STEPS) * (Math.PI / 2), c = Math.cos(angle), s = Math.sin(angle);
  return {
    at: (y, out) => {
      const round = Math.max(CORNER + out, 0.05);
      return [side * (halfAt(y) + out - round + round * c), y, end * (endAt(end, y) + out - round + round * s)];
    },
    side: 0, z: end * END, x: side * HALF,
  };
});

/** Every piece of the bus by part, facing +z. */
function busParts(): Map<Part, Piece[]> {
  const parts = new Map<Part, Piece[]>();
  const add: Add = (part, geometry, shade = 1) => {
    const pieces = parts.get(part) ?? [];
    pieces.push({ geometry, shade });
    parts.set(part, pieces);
  };
  addWalls(add);
  addRoof(add);
  addTrim(add);
  addRiders(add);
  addFront(add);
  addBack(add);
  for (const z of AXLES) for (const side of [1, -1]) {
    addWheelArch(side, z, add);
    addWheel(WHEEL, 0.4, [side * (HALF - 0.16), AXLE_Y, z], side, NEAR, (part, geometry, shade) => add(part as Part, geometry, shade));
    add('hub', wheelNuts(side, z), 0.5);
  }
  return parts;
}

/** A ring of dark nuts on a wheel's hub, which show it turning. */
function wheelNuts(side: number, axle: number): THREE.BufferGeometry {
  const skin = new Skin(), out = side * (HALF + 0.075), count = 8;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2, y = AXLE_Y + Math.cos(angle) * 0.29, z = axle + Math.sin(angle) * 0.29;
    skin.fill(Array.from({ length: 6 }, (_, k): Point => [out, y + Math.cos((k * Math.PI) / 3) * 0.032, z + Math.sin((k * Math.PI) / 3) * 0.032]), [0, y, z]);
  }
  return skin.geometry();
}

/** Builds the bus as a `BusShape`, facing north. */
export function buildBus(design: BusDesign = 'cougar'): BusShape {
  const parts = busParts();
  const livery = coloured(parts.get('livery')!, null, design);
  const rest = mergeGeometries([...parts].filter(([part]) => part !== 'livery').map(([part, pieces]) => coloured(pieces, part as keyof typeof COLOURS, design)))!;
  // Built facing +z: turn it round to face north like the map's buses.
  livery.rotateY(Math.PI);
  rest.rotateY(Math.PI);
  return { livery, rest };
}

/**
 * The bus you drive in the driving game: the same shapes, facing +z as the game's cars do, one
 * mesh a part, named as the cars' parts are (`bus_tyre`, `bus_lamp`). Its glass is `bus_window`,
 * so the game keeps it solid: there's nothing modelled inside. Its body is white, for the painting
 * to go on: each corner says where on the bus it is (`wrapAt`), how much of the painting it wears
 * (`film`) and how brightly its window shines after dark (`glow`). The game lights the lamps itself.
 */
export function buildDrivenBus(design: BusDesign = 'cougar'): THREE.Group {
  const bus = new THREE.Group();
  for (const [part, pieces] of busParts()) {
    const name = `bus_${part === 'glass' ? 'window' : part}`;
    const color = part === 'livery' ? '#ffffff' : part === 'hub' ? DESIGNS[design].hub : COLOURS[part];
    const shape = lit(pieces, TALL, part === 'tyre' || part === 'hub'), position = shape.getAttribute('position');
    const wrapAt = new Float32Array(position.count * 3), film = new Float32Array(position.count), glow = new Float32Array(position.count * 3);
    const shine = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i), z = position.getZ(i);
      wrapAt.set([-position.getX(i), y, -z], i * 3);
      film[i] = part === 'livery' ? 1 : filmOn(part, z, design);
      if (part === 'glass' || part === 'film') glowOf(part, y, z, shine).toArray(glow, i * 3);
    }
    shape.setAttribute('wrapAt', new THREE.BufferAttribute(wrapAt, 3));
    shape.setAttribute('film', new THREE.BufferAttribute(film, 1));
    shape.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
    bus.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ name, color })));
  }
  return bus;
}

/** An upright rectangle as an outline (across, up), anticlockwise. */
const upright = ([u0, u1]: [number, number], [v0, v1]: [number, number]): [number, number][] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** The painted body: two sides and two ends with their windows set in, joined by round corners. */
function addWalls(add: Add): void {
  const paint = new Skin(), reveal = new Skin();
  const middle: Point = [0, 1.6, 0];

  interface Opening { shape: [number, number][]; door?: boolean; filmed?: boolean }
  const wall = (outline: [number, number][], openings: Opening[], place: (u: number, v: number, depth: number) => Point) => {
    const holes = openings.map(({ shape, door }) => roundCorners(shape, door ? 0.06 : 0.11, 2));
    const flat = (points: readonly [number, number][]) => points.map(([u, v]) => new THREE.Vector2(u, v));
    const all = [...outline, ...holes.flat()];
    for (const corners of THREE.ShapeUtils.triangulateShape(flat(outline), holes.map(flat))) {
      const [p, q, r] = corners.map((i) => place(all[i][0], all[i][1], 0));
      paint.tri(p, q, r, [p[0] * 0.5, p[1], p[2] * 0.5]);
    }
    holes.forEach((hole, k) => {
      const cu = (openings[k].shape[0][0] + openings[k].shape[1][0]) / 2, cv = (openings[k].shape[0][1] + openings[k].shape[2][1]) / 2;
      const depth = openings[k].door ? 0.07 : GLASS_IN;
      hole.forEach((p, i) => {
        const q = hole[(i + 1) % hole.length];
        reveal.quad(place(...p, 0), place(...q, 0), place(...q, depth), place(...p, depth), place(p[0] + q[0] - cu, p[1] + q[1] - cv, depth / 2));
      });
      const inside: Point = [0, cv, place(cu, cv, 0)[2] * 0.5];
      if (!openings[k].door) {
        add(openings[k].filmed ? 'film' : 'glass', glazed(hole, (u, v) => place(u, v, GLASS_IN), inside));
        return;
      }
      // A door: two dark-framed leaves, each with a tall window, and a bright rail to hold on each.
      reveal.fill(hole.map(([u, v]) => place(u, v, depth)), inside);
      const half = (openings[k].shape[1][0] - openings[k].shape[0][0]) / 2;
      for (const side of [1, -1]) {
        const leaf: [number, number] = side > 0 ? [cu + 0.035, cu + half - 0.07] : [cu - half + 0.07, cu - 0.035];
        add('glass', glazed(roundCorners(upright(leaf, [DOOR[0] + 0.12, DOOR[1] - 0.09]), 0.06, 2), (u, v) => place(u, v, depth - 0.02), inside));
        const rail = place(cu + side * 0.1, 1.2, 0.03);
        add('trim', softBox(0.03, 0.62, 0.035, rail[0], 0.95, rail[2], 0.01));
      }
    });
  };

  // Along the bottom of a side, up and over each wheel.
  const archEnds = AXLES.slice().sort((p, q) => p - q);
  const bottom: [number, number][] = archEnds.flatMap((z): [number, number][] => [
    [z - ARCH, SILL],
    ...Array.from({ length: ARCH_STEPS + 1 }, (_, i): [number, number] => {
      const angle = Math.PI * (1 - i / ARCH_STEPS);
      return [z + ARCH * Math.cos(angle), AXLE_Y + ARCH * Math.sin(angle)];
    }),
    [z + ARCH, SILL],
  ]);
  const straight = END - CORNER;
  for (const side of [1, -1]) {
    const from = (y: number) => -(endAt(-1, y) - CORNER), to = (y: number) => endAt(1, y) - CORNER;
    const outline: [number, number][] = [[from(SILL), SILL], ...bottom, [to(SILL), SILL], [to(EAVE), EAVE], [from(EAVE), EAVE]];
    const panes: [number, number][] = side > 0
      ? [[-4.4, -3.07], [-2.93, -1.6], [-1.46, -0.13], [0.01, 1.34], [1.48, 2.81], [2.95, 4.4]]
      : [[-4.4, -2.87], [-2.71, -1.2], [0.2, 1.66], [1.8, 3.26]];
    const openings: Opening[] = panes.map((pane) => ({ shape: upright(pane, WINDOW), filmed: !(side > 0 && pane[1] > DRIVER) }));
    if (side < 0) for (const door of [FRONT_DOOR, BACK_DOOR]) openings.push({ shape: upright(door, DOOR), door: true });
    wall(outline, openings, (u, v, depth) => [side * (halfAt(v) - depth), v, Math.max(-straight, Math.min(straight, u))]);
  }
  for (const end of [1, -1]) {
    const x = (y: number) => halfAt(y) - CORNER;
    const outline: [number, number][] = [[-x(SILL), SILL], [x(SILL), SILL], [x(EAVE), EAVE], [-x(EAVE), EAVE]];
    // A big windscreen in two panes, and one smaller window at the back.
    const openings: Opening[] = (end > 0 ? [upright([-0.95, -0.035], [1.3, 2.44]), upright([0.035, 0.95], [1.3, 2.44])] : [upright([-0.82, 0.82], [1.78, 2.4])]).map((shape) => ({ shape }));
    wall(outline, openings, (u, v, depth) => [u, v, end * (endAt(end, v) - depth)]);
    for (const side of [1, -1]) {
      const spots = roundCorner(side, end);
      paint.band(spots.map((s) => s.at(SILL, 0)), spots.map((s) => s.at(EAVE, 0)), middle);
    }
  }
  add('livery', paint.geometry(40));
  add('seal', reveal.geometry(50));
}

/** People on board, as soft dark shapes against the windows: hardly there by day, and clear once the lights are on behind them. */
function addRiders(add: Add): void {
  const rider = (place: (u: number, v: number) => Point, size: number, tall: number, down = 0) => {
    const skin = new Skin(), foot = WINDOW[0] + 0.005, inside = place(0, foot).map((n) => n * 0.5) as [number, number, number];
    const shoulders: [number, number][] = [[-0.23, 0], [0.23, 0], [0.21, 0.11], [0.12, 0.19], [-0.12, 0.19], [-0.21, 0.11]];
    skin.fill(shoulders.map(([u, v]) => place(u * size, foot + v * tall)), inside);
    const head = Array.from({ length: 10 }, (_, i): Point => {
      const angle = (i / 10) * Math.PI * 2;
      return place(Math.sin(angle) * 0.125 * size, foot + 0.28 * tall + Math.cos(angle) * 0.14 * size);
    });
    skin.fill(head, inside);
    // Down to the bottom of a window that starts lower than the seats.
    if (down) skin.quad(place(-0.23 * size, foot - down), place(0.23 * size, foot - down), place(0.23 * size, foot), place(-0.23 * size, foot), inside);
    add('rider', skin.geometry());
  };
  // Just outside the glass, in the depth of the window frame.
  const depth = GLASS_IN - 0.008;
  for (const side of [1, -1]) {
    for (const [i, z] of RIDERS.entries()) rider((u, v) => [side * (halfAt(v) - depth), v, z + u], 0.95 + (i % 2) * 0.1, 0.92 + ((i * 7) % 3) * 0.12);
  }
  rider((u, v) => [halfAt(v) - depth, v, DRIVER + u], 1, 1.1);
  rider((u, v) => [0.5 + u, v, endAt(1, v) - depth], 1, 1.1, 0.31);
}

/** Every spot round the bus, from the back of its left side forwards and round, the sides cut at each of `cuts`. */
function allRound(cuts: readonly number[] = []): Spot[] {
  const along = cuts.slice().sort((p, q) => p - q);
  return [
    ...along.map((z) => onSide(1, z)), ...roundCorner(1, 1), ...roundCorner(-1, 1).reverse(),
    ...along.slice().reverse().map((z) => onSide(-1, z)), ...roundCorner(-1, -1), ...roundCorner(1, -1).reverse(),
  ];
}

/** A band wrapped along `spots`, its cross-section `profile` (how far out from the skin, how high), leaving out what `skip` says. */
function wrapped(spots: readonly Spot[], profile: readonly (readonly [out: number, y: number])[], core: readonly [out: number, y: number], options: { closed?: boolean; skip?: (a: Spot, b: Spot) => boolean; crease?: number } = {}): THREE.BufferGeometry {
  const skin = new Skin();
  for (let i = 0; i + (options.closed ? 0 : 1) < spots.length; i++) {
    const a = spots[i], b = spots[(i + 1) % spots.length];
    if (options.skip?.(a, b)) continue;
    const row = (s: Spot) => profile.map(([out, y]) => s.at(y, out));
    const ca = a.at(core[1], core[0]), cb = b.at(core[1], core[0]);
    skin.band(row(a), row(b), [(ca[0] + cb[0]) / 2, core[1], (ca[2] + cb[2]) / 2]);
  }
  return skin.geometry(options.crease ?? 50);
}

/** The roof, sitting on the body like a lid with a soft round edge, and the air conditioner on its back half. */
function addRoof(add: Add): void {
  const spots = allRound();
  const top: [number, number] = [-0.42, 3.3];
  // The painting runs up over the roof's edge; the top is cream.
  add('livery', wrapped(spots, [[-0.02, EAVE - 0.01], [0.035, EAVE + 0.03], [0.035, 2.96], [0.005, 3.09], [-0.04, 3.155]], [-0.6, 2.7], { closed: true, crease: 60 }));
  add('roof', wrapped(spots, [[-0.04, 3.155], [-0.075, 3.2], [-0.2, 3.272], top], [-0.6, 2.7], { closed: true, crease: 60 }));
  const lid = new Skin();
  lid.fill(spots.map((s) => s.at(top[1], top[0])), [0, 2, 0]);
  add('roof', lid.geometry());
  // A thin shadow line where the roof meets the body.
  add('livery', wrapped(spots, [[0.006, EAVE - 0.045], [0.006, EAVE]], [-0.2, EAVE], { closed: true }), 0.55);

  add('roof', softBox(1.7, 0.24, 2.6, 0, 3.24, -2.4, 0.09), 0.93);
  for (let i = 0; i < 5; i++) add('seal', box(1.1, 0.012, 0.07, 0, 3.478, -3.2 + i * 0.16));
  add('roof', softBox(0.8, 0.09, 0.8, 0, 3.28, -0.35, 0.035), 0.95);
}

/** The rolled bottom edge, seams between the panels, and the chunky bumpers. */
function addTrim(add: Add): void {
  // The bottom edge rolls under, between the wheels.
  const archEdges = AXLES.flatMap((z) => [z - ARCH, z + ARCH]);
  const inArch = (a: Spot, b: Spot) => a.side !== 0 && a.side === b.side && AXLES.some((z) => Math.abs((a.z + b.z) / 2 - z) < ARCH);
  add('livery', wrapped(allRound(archEdges), [[0, SILL], [-0.03, SILL - 0.08], [-0.12, SILL - 0.11]], [-0.2, SILL + 0.1], { closed: true, skip: inArch, crease: 70 }), 0.9);
  add('seal', box(1.7, 0.05, 2 * END - 0.6, 0, SILL - 0.1, 0));

  // Seams between the panels, a darker stroke of the paint.
  for (const [side, z] of [[1, -4.3], [1, -1.4], [1, -0.1], [1, 1.2], [1, 3.75], [-1, -4.3], [-1, -1.5], [-1, 0.9]]) {
    const skin = new Skin();
    const at = (y: number, dz: number) => onSide(side, z + dz).at(y, 0.004);
    skin.quad(at(SILL, -0.011), at(SILL, 0.011), at(SEAM_TOP, 0.011), at(SEAM_TOP, -0.011), [0, 1, z]);
    add('livery', skin.geometry(), 0.5);
  }

  for (const end of [1, -1]) {
    // (Shorter round the front, where the door is.)
    const reach = end > 0 ? FRONT_DOOR[1] + 0.05 : END - 0.78;
    const path = [onSide(1, end * reach), ...roundCorner(1, end), ...roundCorner(-1, end).reverse(), onSide(-1, end * reach)];
    // It stands well out from the ends, and thins to the body along the sides (clear of the front door).
    const skin = new Skin(), face: [number, number][] = [[0, 0.75], [0.7, 0.74], [1, 0.64], [1, 0.4], [0.75, 0.3], [0, 0.28]];
    const deep = (s: Spot) => { const [, , z] = s.at(0.5, 0); return 0.07 + 0.25 * THREE.MathUtils.smoothstep(Math.abs(z), reach + 0.05, END - 0.05); };
    const row = (s: Spot) => face.map(([out, y]) => s.at(y, out * deep(s)));
    for (let i = 0; i + 1 < path.length; i++) {
      const p = path[i].at(0.5, 0.02), q = path[i + 1].at(0.5, 0.02);
      skin.band(row(path[i]), row(path[i + 1]), [(p[0] + q[0]) / 2, 0.52, (p[2] + q[2]) / 2]);
    }
    for (const s of [path[0], path[path.length - 1]]) skin.fill(row(s), [s.x, 0.5, end * END]);
    add('bumper', skin.geometry(60));
  }
}

/** A round headlamp or signal set in a bright rim, facing out of an end. */
function roundLamp(part: Part, radius: number, x: number, y: number, end: number, add: Add): void {
  const at: Point = [x, y, end * endAt(end, y)];
  add('trim', turned([[-0.03, radius * 1.25], [0.03, radius * 1.2], [0.045, radius * 1.08], [0.02, radius * 0.95]], 14, at, 'z', end, 60));
  add(part, turned([[0.02, radius], [0.05, radius * 0.6], [0.06, 0]], 14, at, 'z', end, 70));
}

/** The destination sign's board, lamps, a smiling grille, the wipers, the mirrors, and the bike rack folded up on the bumper. */
function addFront(add: Add): void {
  const roofFace = endAt(1, EAVE) + 0.035;
  // The board behind the route's sign (see `SIGN`).
  add('seal', softBox(1.86, 0.33, 0.08, 0, 2.62, roofFace, 0.03));

  for (const side of [1, -1]) {
    roundLamp('lamp', 0.165, side * 0.84, 1.03, 1, add);
    roundLamp('signal', 0.065, side * 0.57, 1.07, 1, add);
    // A big mirror hanging from a curved arm at each front corner, like an ear.
    add('seal', softBox(0.34, 0.06, 0.07, side * (HALF + 0.1), 2.44, END - 0.22, 0.025));
    add('bumper', softBox(0.13, 0.46, 0.27, side * (HALF + 0.27), 2.0, END - 0.22, 0.055));
    add('trim', dash(0.09, 0.36, [side * (HALF + 0.27), 2.23, END - 0.22 - 0.137], -1), 0.85);
  }
  const face = endAt(1, 1);
  add('trim', softBox(0.8, 0.13, 0.05, 0, 0.8, face, 0.025));
  for (const y of [0.835, 0.875]) add('seal', dash(0.7, 0.022, [0, y, face + 0.0255], 1));

  // A wiper resting on each half of the windscreen.
  for (const side of [1, -1]) {
    const skin = new Skin();
    const on = (x: number, y: number): Point => [side * x, y, endAt(1, y) - GLASS_IN + 0.008];
    skin.quad(on(0.12, 1.34), on(0.12, 1.365), on(0.74, 1.5), on(0.74, 1.48), [0, 1.4, 0]);
    add('seal', skin.geometry());
  }

  // The bike rack: a dark hoop with two trays, folded up against the front.
  const rack = END + 0.2;
  for (const side of [1, -1]) add('bumper', softBox(0.05, 0.5, 0.05, side * 0.44, 0.72, rack, 0.018));
  add('bumper', softBox(0.93, 0.05, 0.05, 0, 1.2, rack, 0.018));
  add('bumper', softBox(0.86, 0.035, 0.04, 0, 0.98, rack, 0.012));
}

/** The tall tail lamps, the engine's louvres under the back window, and the number plate. */
function addBack(add: Add): void {
  const face = -endAt(-1, 1);
  for (const side of [1, -1]) {
    add('trim', softBox(0.25, 0.62, 0.07, side * 0.87, 0.8, face, 0.03));
    add('tail', softBox(0.19, 0.34, 0.09, side * 0.87, 1.05, face - 0.012, 0.035));
    add('signal', softBox(0.19, 0.17, 0.09, side * 0.87, 0.84, face - 0.012, 0.035));
  }
  add('seal', softBox(1.24, 0.5, 0.05, 0, 0.86, face, 0.02));
  for (let i = 0; i < 5; i++) add('livery', softBox(1.16, 0.05, 0.05, 0, 0.9 + i * 0.09, face - 0.018, 0.015), 0.85);
  add('plate', box(0.42, 0.15, 0.03, 0, 1.58, -endAt(-1, 1.6) - 0.012));
  for (const [x, w] of [[-0.13, 0.07], [-0.05, 0.05], [0.05, 0.08], [0.14, 0.05]]) add('seal', dash(w, 0.06, [x, 1.655, -endAt(-1, 1.6) - 0.0285], -1));
}

/** The dark inside of a wheel opening, and the rolled lip round it. */
function addWheelArch(side: number, axle: number, add: Add): void {
  const well = new Skin(), lip = new Skin(), last = ARCH_STEPS + 2;
  // Straight up from the bottom of the side to the axle's height, round over the wheel, and down again.
  const spot = (i: number, radius: number, out: number): Point => {
    const angle = Math.PI * Math.min(1, Math.max(0, (i - 1) / ARCH_STEPS));
    const y = SILL + (AXLE_Y - SILL) * Math.min(1, i, last - i) + radius * Math.sin(angle);
    return [side * (halfAt(y) + out), y, axle + radius * Math.cos(angle)];
  };
  const deep = (i: number): Point => { const [, y, z] = spot(i, ARCH, 0); return [side * (HALF - 0.5), y, z]; };
  for (let i = 1; i <= last; i++) {
    // The well faces in towards the wheel: away from a spot straight out through its roof.
    const [, y, z] = spot(i - 0.5, ARCH * 2, 0);
    well.quad(spot(i - 1, ARCH, 0), spot(i, ARCH, 0), deep(i), deep(i - 1), [side * (HALF - 0.25), y, z]);
    const profile = (k: number) => [spot(k, ARCH + 0.055, -0.006), spot(k, ARCH + 0.03, 0.035), spot(k, ARCH - 0.012, -0.004)];
    lip.band(profile(i - 1), profile(i), spot(i - 0.5, ARCH + 0.02, -0.06));
  }
  well.fill(Array.from({ length: last + 1 }, (_, i) => deep(i)), [0, AXLE_Y, axle]);
  add('arch', well.geometry(30));
  add('livery', lip.geometry(70), 0.88);
}

/** The bus's height, for the painted light. */
const TALL = 3.3;

/** The painted light at a height: cool and a little darker underneath, warm on top. */
export function busLight(y: number, into = new THREE.Color()): THREE.Color {
  return paintedLight(y, TALL, into);
}

/** How brightly a corner of a part shines after dark: warm light through the windows, brightest up by the ceiling lamps, with the driver's end kept dim. */
function glowOf(part: keyof typeof COLOURS, y: number, z: number, into: THREE.Color): THREE.Color {
  if (part === 'lamp') return into.setRGB(1, 0.86, 0.6);
  if (part === 'tail') return into.setRGB(0.55, 0.03, 0.02);
  if (part !== 'glass' && part !== 'film') return into.setRGB(0, 0, 0);
  const bright = (z > END - 0.35 ? 0.3 : 1) * THREE.MathUtils.lerp(0.35, 1, THREE.MathUtils.smoothstep(y, z > END - 0.35 ? 0.6 : 1.2, WINDOW[1]));
  return into.setRGB(0.9 * bright, 0.4 * bright, 0.085 * bright);
}

/** How much of the painting lies over a part (a window, or a rider behind one) at `z` along the bus. */
function filmOn(part: keyof typeof COLOURS, z: number, design: BusDesign): number {
  return (part === 'film' || (part === 'rider' && z < DRIVER - 0.5)) && DESIGNS[design].films(z) ? FILM : 0;
}

/** One part's pieces as a single shape, its corners coloured by the painted light and road dust (the livery, by the light alone: a tint). */
function coloured(pieces: Piece[], part: keyof typeof COLOURS | null, design: BusDesign): THREE.BufferGeometry {
  const shape = lit(pieces, TALL, part === 'tyre' || part === 'hub');
  const light = shape.getAttribute('light'), dust = shape.getAttribute('dust');
  const base = new THREE.Color(part === 'hub' ? DESIGNS[design].hub : part ? COLOURS[part] : '#ffffff'), shown = new THREE.Color();
  const colours = new Float32Array(light.count * 3);
  for (let i = 0; i < light.count; i++) {
    shown.copy(base);
    if (part) shown.lerp(DUST, dust.getX(i));
    colours.set([shown.r * light.getX(i), shown.g * light.getY(i), shown.b * light.getZ(i)], i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  if (part) {
    const position = shape.getAttribute('position'), glow = new Float32Array(light.count * 3);
    for (let i = 0; i < light.count; i++) glowOf(part, position.getY(i), position.getZ(i), shown).toArray(glow, i * 3);
    shape.setAttribute('glow', new THREE.BufferAttribute(glow, 3));
    // Each wheel's axle (its height and place along the bus, once turned round, and 1), so the wheels can turn; 0s for the rest.
    const axle = new Float32Array(light.count * 3);
    if (part === 'tyre' || part === 'hub') for (let i = 0; i < light.count; i++) axle.set([AXLE_Y, -AXLES[position.getZ(i) > 0 ? 0 : 1], 1], i * 3);
    shape.setAttribute('axle', new THREE.BufferAttribute(axle, 3));
    shape.setAttribute('film', new THREE.BufferAttribute(Float32Array.from({ length: light.count }, (_, i) => filmOn(part, position.getZ(i), design)), 1));
  }
  return shape.deleteAttribute('light').deleteAttribute('dust');
}
