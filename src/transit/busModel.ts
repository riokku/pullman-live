import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The bus, split in two: the livery (painted in each route's colour on the
 * map) and the rest (windows, wheels, lamps, white roof), coloured here. Both
 * face north (-z), like the map's buses, and both carry the painted light in
 * their vertex colours: warm on top, cool underneath (for the livery, as a
 * tint over the route's colour).
 */
export interface BusShape {
  livery: THREE.BufferGeometry;
  rest: THREE.BufferGeometry;
}

/**
 * The storybook bus (docs/storybook-style.md: "a little rounder and shorter, with big wheels and
 * chunky bumpers, like toys"), built in code like the houses and shops (decision 0025). It is
 * about 10.7 m long with its bumpers, 2.7 m wide and 3.3 m tall to its roof, which hides the map's
 * chevron (it shows the bus's heading only on the plain stand-in shape).
 */
export async function loadBusModel(): Promise<BusShape> {
  return buildBus();
}

/** Half the body's width, to the outside of its sides. */
const HALF = 1.33;
/** The ends of the body, front (+z, as built) and back. */
const FRONT = 5.0, BACK = -5.0;
/** Where the axles are, as built (the bus is turned round at the end). */
const AXLES = [3.2, -2.9];
/** The wheels' radius: big, like a toy's. */
const WHEEL = 0.66;
/** How high the axles are: fourteen-sided wheels sit on a flat side, a little under their radius from the axle. */
const AXLE_Y = WHEEL * Math.cos(Math.PI / 14);

const COLOURS = {
  roof: '#fbf3e4',
  stripe: '#fbf3e4',
  glass: '#2c5566',
  door: '#3b6b78',
  doorFrame: '#2a2d33',
  sign: '#f2b84b',
  bumper: '#3f434c',
  arch: '#1f2026',
  tyre: '#2b2b30',
  hub: '#d9d4c7',
  lamp: '#fff1c9',
  tail: '#c8372d',
  pod: '#e8e2d6',
  rack: '#2a2c31',
};

/** One piece of the bus: its shape and colour (null for the livery, which takes the route's colour). */
interface Piece {
  geometry: THREE.BufferGeometry;
  colour: string | null;
}

/** Builds the bus as a `BusShape`, facing north. */
export function buildBus(): BusShape {
  const pieces: Piece[] = [];
  const add = (geometry: THREE.BufferGeometry, colour: string | null) => pieces.push({ geometry, colour });

  // The body, in the route's colour, with its bottom corners rounded; the white roof sits on it like a lid.
  add(roundedSlab(BACK, FRONT, 0.42, 2.62, 2 * HALF, { topFront: 0.12, topBack: 0.12, bottomFront: 0.22, bottomBack: 0.22 }), null);
  add(roundedSlab(BACK - 0.03, FRONT + 0.03, 2.55, 3.3, 2 * HALF + 0.06, { topFront: 0.5, topBack: 0.35, bottomFront: 0.05, bottomBack: 0.05 }), COLOURS.roof);
  // The air conditioner on the roof, towards the back.
  add(roundedSlab(-3.6, -1.0, 3.24, 3.46, 1.7, { topFront: 0.1, topBack: 0.1, bottomFront: 0, bottomBack: 0 }), COLOURS.pod);

  // Windows along both sides, with the doors on the kerb side (the bus's right, -x).
  const panes: [number, number][] = [[-4.4, -3.05], [-2.9, -1.55], [-1.4, -0.05], [0.1, 1.45], [1.6, 2.95], [3.1, 4.45]];
  const frontDoor: [number, number] = [3.3, 4.4], backDoor: [number, number] = [-1.0, 0.05];
  for (const side of [1, -1]) {
    for (const [z0, z1] of panes) {
      const blocked = side < 0 && [frontDoor, backDoor].some(([d0, d1]) => z1 > d0 && z0 < d1);
      if (!blocked) add(sidePanel(side, z0, z1, 1.62, 2.42), COLOURS.glass);
    }
    // A cream stripe under the windows, broken by the doors on the kerb side.
    const stripes: [number, number][] = side > 0 ? [[BACK + 0.1, FRONT - 0.1]] : [[BACK + 0.1, backDoor[0] - 0.05], [backDoor[1] + 0.05, frontDoor[0] - 0.05]];
    for (const [z0, z1] of stripes) add(sidePanel(side, z0, z1, 1.42, 1.52), COLOURS.stripe);
  }
  for (const [z0, z1] of [frontDoor, backDoor]) {
    add(sidePanel(-1, z0, z1, 0.5, 2.46), COLOURS.doorFrame);
    const mid = (z0 + z1) / 2;
    add(sidePanel(-1, z0 + 0.08, mid - 0.03, 0.6, 2.38, 0.08), COLOURS.door);
    add(sidePanel(-1, mid + 0.03, z1 - 0.08, 0.6, 2.38, 0.08), COLOURS.door);
  }

  // The big windscreen and the destination sign above it; a smaller window at the back.
  add(endPanel(1, -1.15, 1.15, 1.2, 2.48, FRONT), COLOURS.glass);
  add(endPanel(1, -0.9, 0.9, 2.68, 3.0, FRONT + 0.03), COLOURS.sign);
  add(endPanel(-1, -0.95, 0.95, 1.8, 2.42, BACK), COLOURS.glass);

  // Chunky bumpers, and the bike rack folded up on the front one.
  add(roundedSlab(FRONT - 0.05, FRONT + 0.32, 0.28, 0.72, 2 * HALF + 0.08, { topFront: 0.12, topBack: 0, bottomFront: 0.12, bottomBack: 0 }), COLOURS.bumper);
  add(roundedSlab(BACK - 0.32, BACK + 0.05, 0.28, 0.72, 2 * HALF + 0.08, { topFront: 0, topBack: 0.12, bottomFront: 0, bottomBack: 0.12 }), COLOURS.bumper);
  for (const x of [-0.55, 0.55]) add(box(0.07, 0.5, 0.07, x, 0.72, FRONT + 0.2), COLOURS.rack);
  add(box(1.17, 0.07, 0.07, 0, 1.18, FRONT + 0.2), COLOURS.rack);

  // Round headlamps and tall tail lamps.
  for (const x of [-0.92, 0.92]) {
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10).rotateX(Math.PI / 2).translate(x, 0.98, FRONT + 0.03), COLOURS.lamp);
    add(box(0.28, 0.5, 0.06, Math.sign(x) * 1.0, 0.95, BACK - 0.03), COLOURS.tail);
  }

  // Mirrors on chunky arms at the front corners.
  for (const side of [1, -1]) {
    add(box(0.32, 0.07, 0.07, side * (HALF + 0.14), 2.35, FRONT - 0.25), COLOURS.rack);
    add(box(0.1, 0.42, 0.24, side * (HALF + 0.33), 2.0, FRONT - 0.25), COLOURS.rack);
  }

  // Big wheels in dark arches, with cream hubcaps.
  for (const z of AXLES) {
    for (const side of [1, -1]) {
      add(new THREE.CircleGeometry(WHEEL + 0.16, 14, 0, Math.PI).rotateY((side * Math.PI) / 2).translate(side * (HALF + 0.005), AXLE_Y, z), COLOURS.arch);
      add(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.42, 14).rotateZ(Math.PI / 2).translate(side * (HALF + 0.05 - 0.21), AXLE_Y, z), COLOURS.tyre);
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10).rotateZ(Math.PI / 2).translate(side * (HALF + 0.07), AXLE_Y, z), COLOURS.hub);
    }
  }

  const livery = merge(pieces.filter((p) => p.colour === null));
  const rest = merge(pieces.filter((p) => p.colour !== null));
  // Built facing +z: turn it round to face north like the map's buses.
  livery.rotateY(Math.PI);
  rest.rotateY(Math.PI);
  return { livery, rest };
}

/** The roundness of each corner of a slab seen from the side, in metres. */
interface Corners {
  topFront: number;
  topBack: number;
  bottomFront: number;
  bottomBack: number;
}

/** How far the edges of a slab are rounded off across its width. */
const BEVEL = 0.06;

/**
 * A slab running from `z0` to `z1` along the bus and from `y0` to `y1` up, `width` across,
 * with its corners rounded as seen from the side and its edges softened across.
 */
function roundedSlab(z0: number, z1: number, y0: number, y1: number, width: number, corners: Corners): THREE.BufferGeometry {
  // The bevel grows the outline, so the outline drawn is that much smaller.
  const a = z0 + BEVEL, b = z1 - BEVEL, c = y0 + BEVEL, d = y1 - BEVEL;
  const r = (v: number) => Math.max(0, Math.min(v - BEVEL, (b - a) / 2, (d - c) / 2));
  const tf = r(corners.topFront), tb = r(corners.topBack), bf = r(corners.bottomFront), bb = r(corners.bottomBack);
  const shape = new THREE.Shape();
  shape.moveTo(a + bb, c);
  shape.lineTo(b - bf, c);
  if (bf) shape.absarc(b - bf, c + bf, bf, -Math.PI / 2, 0, false);
  shape.lineTo(b, d - tf);
  if (tf) shape.absarc(b - tf, d - tf, tf, 0, Math.PI / 2, false);
  shape.lineTo(a + tb, d);
  if (tb) shape.absarc(a + tb, d - tb, tb, Math.PI / 2, Math.PI, false);
  shape.lineTo(a, c + bb);
  if (bb) shape.absarc(a + bb, c + bb, bb, Math.PI, (3 * Math.PI) / 2, false);
  const depth = width - 2 * BEVEL;
  const slab = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 1, curveSegments: 4 });
  // The outline is drawn along the bus (z) and up (y) and pushed out across it (x), centred.
  return slab.rotateY(-Math.PI / 2).translate(depth / 2, 0, 0);
}

/** A box `w` wide, `h` tall and `l` long, its bottom `y` up. */
function box(w: number, h: number, l: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, l).translate(x, y + h / 2, z);
}

/** A thin panel on one side of the body (`side` 1 for +x, -1 for -x), from `z0` to `z1` and `y0` to `y1`. */
function sidePanel(side: number, z0: number, z1: number, y0: number, y1: number, thick = 0.05): THREE.BufferGeometry {
  return box(thick, y1 - y0, z1 - z0, side * (HALF + thick / 2 - 0.01), y0, (z0 + z1) / 2);
}

/** A thin panel on the front (`end` 1) or back (`end` -1), from `x0` to `x1` and `y0` to `y1`, on the face at `at`. */
function endPanel(end: number, x0: number, x1: number, y0: number, y1: number, at: number): THREE.BufferGeometry {
  const thick = 0.05;
  return box(x1 - x0, y1 - y0, thick, (x0 + x1) / 2, y0, at + end * (thick / 2 - 0.01));
}

/** The bus's height, for the painted light. */
const TALL = 3.3;
const COOL = new THREE.Color(0.8, 0.84, 0.95);
const WARM = new THREE.Color(1.06, 1.03, 0.95);

/** The painted light at a height: cool and a little darker underneath, warm on top. */
export function busLight(y: number, into = new THREE.Color()): THREE.Color {
  const t = THREE.MathUtils.smoothstep(y / TALL, 0.05, 0.95);
  return into.copy(COOL).lerp(WARM, t);
}

/** The pieces as one flat-shaded geometry, each corner coloured by its piece and the painted light. */
function merge(pieces: Piece[]): THREE.BufferGeometry {
  const light = new THREE.Color(), base = new THREE.Color();
  const flat = pieces.map(({ geometry, colour }) => {
    const g = (geometry.index ? geometry.toNonIndexed() : geometry).deleteAttribute('uv').deleteAttribute('normal');
    const position = g.getAttribute('position');
    const colours = new Float32Array(position.count * 3);
    base.set(colour ?? '#ffffff');
    for (let i = 0; i < position.count; i++) {
      busLight(position.getY(i), light).multiply(base);
      colours.set([light.r, light.g, light.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return g;
  });
  const merged = mergeGeometries(flat)!;
  merged.computeVertexNormals();
  return merged;
}
