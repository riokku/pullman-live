import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Font, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import type { MapData } from './data';
import { Part } from './drive/streetKit';
import fontData from './fonts/dejavu-sans-bold.json';
import { StreetFinder, stopApproach } from './roadMarkings';
import { paintedFinish } from './storybook';
import { shortStreetName } from './streetNames';

/**
 * The stop signs OpenStreetMap maps (decision 0072). Each was only a white stop line on the road;
 * now a red octagon on a grey post stands at the right-hand edge of the lane heading into the
 * junction, facing the traffic, just short of the stop line. On top of its post, as on many
 * American stop signs, two green street-name blades cross: one naming the street the sign is on, one the street it meets.
 */

/** Where a stop sign stands, which way it faces (`heading` turns its face, +z, towards the traffic), and the names on its blades. */
export interface StopSign {
  x: number;
  z: number;
  heading: number;
  /** the street the sign is on, and the way it runs (unit x, z) */
  street?: string;
  streetDir: [number, number];
  /** the street it meets, and the way that one runs */
  cross?: string;
  crossDir: [number, number];
}

/** The post stands this far beyond the street's edge (metres): just behind the curb... */
const BEHIND_EDGE = 0.75;
/** ...and this far back from the stop line, away from the junction. */
const BEFORE_LINE = 0.6;
/** How far a post may step further back to keep off another street (metres) before it's left out. */
const MAX_STEP_BACK = 4;
/** How big the post is, for the car to bump in drive mode (metres). */
export const STOP_SIGN_RADIUS = 0.12;

/** The octagon: across its flats (a real one is 0.76 m), and the height of its middle (metres). */
const ACROSS = 0.8;
const MIDDLE = 2.05;
/** The name blades: their height and thickness, how high each one's middle is, and the post's top (metres). */
const BLADE_HIGH = 0.17;
const BLADE_LOW_MIDDLE = 2.78;
const BLADE_HIGH_MIDDLE = 2.97;
const POST_TOP = 3.07;

const RED = '#c4302a';
const WHITE = '#f4f1ea';
const POST = '#9ba2a6';
const BACK = '#8e9599';
const GREEN = '#2f6b46';

/** Whether (x, z) is inside any of the outlines. */
function insideAny(x: number, z: number, outlines: readonly (readonly number[])[]): boolean {
  return outlines.some((p) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) {
      const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
}

/** Where each mapped stop sign stands. Signs that can't stand clear of the streets and buildings are left out. */
export function stopSignSpots(map: Pick<MapData, 'roads' | 'buildings' | 'stops'>): StopSign[] {
  const stops = map.stops ?? [];
  if (!stops.length) return [];
  const streets = new StreetFinder(map.roads);
  const out: StopSign[] = [];
  for (let i = 0; i + 1 < stops.length; i += 2) {
    const approach = stopApproach(stops[i], stops[i + 1], streets);
    if (!approach) continue;
    const { road, hx, hz, across } = approach;
    // Traffic keeps right, so the sign stands on the right of the way in.
    const rx = -hz, rz = hx;
    const out0 = road.w / 2 + BEHIND_EDGE;
    let placed: { x: number; z: number } | null = null;
    for (let back = BEFORE_LINE; back <= BEFORE_LINE + MAX_STEP_BACK; back += 0.5) {
      const x = approach.x - hx * back + rx * out0, z = approach.z - hz * back + rz * out0;
      // Clear of every street's surface (the post's own street included), with a little room.
      if (streets.at(x, z, 0.35)) continue;
      placed = { x, z };
      break;
    }
    if (!placed) continue;
    const near = map.buildings.filter(({ p }) => Math.abs(p[0] - placed.x) < 200 && Math.abs(p[1] - placed.z) < 200).map((b) => b.p);
    if (insideAny(placed.x, placed.z, near)) continue;
    out.push({
      x: placed.x,
      z: placed.z,
      heading: Math.atan2(-hx, -hz),
      street: bladeName(road.n),
      streetDir: [hx, hz],
      ...crossStreet(map.roads, approach.x + hx * 6, approach.z + hz * 6, hx, hz, road.n, across?.road.w ?? 6),
    });
  }
  return out;
}

/**
 * The street met at a junction near (jx, jz), heading in the way (hx, hz): the named street there
 * that isn't the sign's own (`own`) and runs most nearly across the way in.
 */
function crossStreet(roads: MapData['roads'], jx: number, jz: number, hx: number, hz: number, own: string | undefined, width: number): Pick<StopSign, 'cross' | 'crossDir'> {
  let best: { name: string; dx: number; dz: number; across: number } | null = null;
  for (const road of roads) {
    if (road.k === 'path' || !road.n || road.n === own) continue;
    const p = road.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
      const len = Math.hypot(dx, dz);
      if (len < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((jx - ax) * dx + (jz - az) * dz) / (len * len)));
      if (Math.hypot(jx - ax - dx * t, jz - az - dz * t) > Math.max(width, road.w) / 2 + 4) continue;
      const across = 1 - Math.abs((dx * hx + dz * hz) / len);
      if (!best || across > best.across) best = { name: road.n, dx: dx / len, dz: dz / len, across };
    }
  }
  return best ? { cross: bladeName(best.name), crossDir: [best.dx, best.dz] } : { crossDir: [-hz, hx] };
}

/** A name longer than this (letters) won't fit on a blade (a campus driveway named for a whole company), so that blade is left off. */
const LONGEST_NAME = 20;

/** The name as a blade shows it, or nothing where there's no name or it's too long. */
function bladeName(name: string | undefined): string | undefined {
  const short = name ? shortStreetName(name) : undefined;
  return short && short.length <= LONGEST_NAME ? short : undefined;
}

/** An octagon with flats top and bottom, facing +z, `across` its flats and `depth` thick. */
function octagon(across: number, depth: number): THREE.BufferGeometry {
  const radius = across / 2 / Math.cos(Math.PI / 8);
  return new THREE.CylinderGeometry(radius, radius, depth, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8);
}

const font = new Font(fontData as unknown as FontData);

/** "STOP" in flat white letters `cap` tall, centred on the origin, facing +z. */
function stopLetters(cap: number): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(font.generateShapes('STOP', 1), 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const scale = cap / (box.max.y - box.min.y);
  return geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, 0).scale(scale, scale, 1);
}

/**
 * One stop sign, without its name blades: a square grey post and the octagon on it, white rimmed,
 * with STOP across it, its plain grey back towards the junction. Its face is +z.
 */
export function stopSignShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.BoxGeometry(0.06, POST_TOP, 0.06).translate(0, POST_TOP / 2, -0.04), POST);
  part.add(new THREE.BoxGeometry(0.06, 0.06, 0.06).translate(0, POST_TOP, -0.04), BACK);
  part.add(octagon(ACROSS, 0.02).translate(0, MIDDLE, 0), BACK);
  part.add(octagon(ACROSS - 0.02, 0.01).translate(0, MIDDLE, 0.012), WHITE);
  part.add(octagon(ACROSS - 0.07, 0.01).translate(0, MIDDLE, 0.016), RED);
  part.add(stopLetters(ACROSS * 0.26).translate(0, MIDDLE, 0.023), WHITE);
  return part.finish(POST_TOP);
}

/** Pixels in the blades' picture: each name's row, the letters, and the picture's width. */
const ROW = 40;
const FONT_PX = 25;
const WIDTH = 1024;

/** Where each name is in the blades' picture (in pixels), and the picture itself. */
function bladePicture(names: readonly string[]): { boxes: Map<string, { x: number; y: number; w: number }>; texture: THREE.CanvasTexture; height: number } {
  const font = `700 ${FONT_PX}px "DejaVu Sans", Inter, system-ui, sans-serif`;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const boxes = new Map<string, { x: number; y: number; w: number }>();
  let x = 0, y = 0;
  for (const name of names) {
    const w = Math.min(WIDTH, Math.ceil(measure.measureText(name).width) + 28);
    if (x + w > WIDTH) { x = 0; y += ROW; }
    boxes.set(name, { x, y, w });
    x += w;
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = THREE.MathUtils.ceilPowerOfTwo(y + ROW);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const [name, box] of boxes) {
    // A thin white rim round each blade, and its name in white.
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x + 3, box.y + 3, box.w - 6, ROW - 6);
    ctx.fillStyle = WHITE;
    ctx.fillText(name, box.x + box.w / 2, box.y + ROW / 2 + 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { boxes, texture, height: canvas.height };
}

/** All the stop signs: the signs as one instanced mesh, and their name blades as one mesh. */
export function buildStopSigns(signs: readonly StopSign[], groundAt: (x: number, z: number) => number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'stop-signs';
  if (!signs.length) return group;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  const mesh = new THREE.InstancedMesh(stopSignShape(), material, signs.length);
  const up = new THREE.Vector3(0, 1, 0);
  signs.forEach(({ x, z, heading }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().compose(
    new THREE.Vector3(x, groundAt(x, z), z),
    new THREE.Quaternion().setFromAxisAngle(up, heading),
    new THREE.Vector3(1, 1, 1),
  )));
  mesh.name = 'stop-sign-posts';
  group.add(mesh);

  const names = [...new Set(signs.flatMap((s) => [s.street, s.cross]).filter((n): n is string => !!n))];
  if (!names.length) return group;
  const picture = bladePicture(names);
  const blades: THREE.BufferGeometry[] = [];
  for (const sign of signs) {
    const y = groundAt(sign.x, sign.z);
    // The post sits a little behind the sign's face; the blades are centred on it.
    const px = sign.x - Math.sin(sign.heading) * 0.04, pz = sign.z - Math.cos(sign.heading) * 0.04;
    const pairs: [string | undefined, [number, number], number][] = [[sign.street, sign.streetDir, BLADE_LOW_MIDDLE], [sign.cross, sign.crossDir, BLADE_HIGH_MIDDLE]];
    for (const [name, [dx, dz], middle] of pairs) {
      if (!name) continue;
      const box = picture.boxes.get(name)!;
      const length = (box.w / ROW) * BLADE_HIGH;
      const u0 = box.x / WIDTH, u1 = (box.x + box.w) / WIDTH;
      const v0 = 1 - (box.y + ROW) / picture.height, v1 = 1 - box.y / picture.height;
      // Each blade runs along its street, so it's read from that street; lettered on both sides.
      for (const side of [1, -1]) {
        const plane = new THREE.PlaneGeometry(length, BLADE_HIGH);
        const uv = plane.getAttribute('uv');
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) === 0 ? u0 : u1, uv.getY(k) === 0 ? v0 : v1);
        plane.translate(0, 0, 0.012);
        if (side < 0) plane.rotateY(Math.PI);
        // The plane runs along x; turn x onto the street's way.
        plane.rotateY(-Math.atan2(dz, dx));
        plane.translate(px, y + middle, pz);
        blades.push(plane);
      }
    }
  }
  const bladeMesh = new THREE.Mesh(mergeGeometries(blades), new THREE.MeshLambertMaterial({ map: picture.texture }));
  bladeMesh.name = 'street-name-blades';
  group.add(bladeMesh);
  return group;
}
