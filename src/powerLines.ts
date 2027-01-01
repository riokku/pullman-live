import * as THREE from 'three';
import { CURB_WIDTH } from './curbs';
import type { MapBuilding, MapData } from './data';
import { Part } from './drive/streetKit';
import { pointAlong } from './drive/smashables';
import { SpatialGrid } from './lines';
import { hashString, seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import { POLE_BEHIND_CURB, type RoomForPole, SPACING, type StreetLight } from './streetLightPoles';
import { inTileOrder } from './townTiles';
import { box } from './vehicleKit';
import { NO_SHAPE } from './wildFlowers';

/**
 * The power lines along the older streets (decision 0294). Their street lights hang from wooden
 * utility poles, which stood bare. Now the poles down one side of each street carry wires: a
 * crossarm with three, a thicker phone line lower down, a transformer on some, a line into each
 * house near by, and here and there a row of starlings. Streets built since 1975 have their lines
 * underground, as do downtown Main Street and the middle of campus.
 */

/** A pole with wires on it: one of the street lights' (`lamp`), or a plain one between them. */
export interface LinePole { x: number; z: number; heading: number; lamp: boolean }
/** A street's poles in order: each has wires to the next. */
export type PowerLine = LinePole[];

/** The wires: how far each is from the pole along its crossarm, and how high (m). */
const ARM_WIRES = [-0.95, 0.5, 0.95], ARM_Y = 8.05, PHONE_Y = 6.1;
/** How far a wire sags in the middle, for each metre it spans. */
const SAG = 0.016;
/** Poles further apart than this have no wire between them (m). */
const LONGEST_SPAN = 95;
/** A light this close along the street is a line's own pole (m). */
const SAME_PLACE = 10;
/** A house this close to a pole gets its line from it (m), joining the wall this high. */
const SERVICE_REACH = 26, SERVICE_Y = 3;

/** The lines along every older street, down whichever side has more of its street lights. */
export function powerLines(map: Pick<MapData, 'roads'>, lights: readonly StreetLight[], room: RoomForPole, overhead: (x: number, z: number) => boolean): PowerLine[] {
  const poles = new SpatialGrid<NonNullable<StreetLight['pole']>>(20);
  for (const { pole } of lights) if (pole) poles.add(pole.x, pole.z, pole.x, pole.z, pole);
  const near = (x: number, z: number) => [-SAME_PLACE, 0, SAME_PLACE].flatMap((dx) => [-SAME_PLACE, 0, SAME_PLACE].flatMap((dz) => poles.at(x + dx, z + dz)))
    .filter((p) => Math.hypot(p.x - x, p.z - z) < SAME_PLACE).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const lines: PowerLine[] = [];
  map.roads.forEach((road, index) => {
    if ((road.k !== 'major' && road.k !== 'minor') || road.b) return;
    const sides = [-1, 1].map((side) => {
      const line: PowerLine = [];
      for (let along = SPACING[road.k as 'major' | 'minor'] / 2; ; along += SPACING[road.k as 'major' | 'minor']) {
        const at = pointAlong(road.p, along);
        if (!at) return line;
        const nx = -at.fz * side, nz = at.fx * side, out = road.w / 2 + CURB_WIDTH + POLE_BEHIND_CURB;
        const x = at.x + nx * out, z = at.z + nz * out;
        if (!overhead(x, z)) continue;
        const own = near(x, z);
        if (own && !line.some((p) => p.x === own.x && p.z === own.z)) line.push({ ...own, lamp: true });
        else if (!own && room(x, z, index, at.x, at.z)) line.push({ x, z, heading: Math.atan2(-nx, -nz), lamp: false });
      }
    });
    const lit = (line: PowerLine) => line.filter((p) => p.lamp).length + line.length / 100;
    const line = lit(sides[0]) >= lit(sides[1]) ? sides[0] : sides[1];
    if (line.length > 1) lines.push(line);
  });
  return lines;
}

/** Where the lines run underground: downtown Main Street and the middle of campus (map metres). */
export const NO_WIRES = [
  { west: -310, east: 290, north: 90, south: 215 },
  { west: 640, east: 1900, north: -330, south: 470 },
];

export interface Wire { from: [number, number, number]; to: [number, number, number]; sag: number }

/** Every wire between the poles, and from each pole to the houses by it (one line to a house). */
export function wiresOf(lines: readonly PowerLine[], buildings: readonly MapBuilding[], groundAt: (x: number, z: number) => number): Wire[] {
  const wires: Wire[] = [];
  const homes = new SpatialGrid<MapBuilding>(30);
  for (const b of buildings) homes.add(b.p[0], b.p[1], b.p[0], b.p[1], b);
  const served = new Set<MapBuilding>();
  for (const line of lines) {
    for (const [k, a] of line.entries()) {
      const ya = groundAt(a.x, a.z), b = line[k + 1], span = b ? Math.hypot(b.x - a.x, b.z - a.z) : Infinity;
      if (span <= LONGEST_SPAN) {
        const yb = groundAt(b.x, b.z);
        for (const [off, y] of [...ARM_WIRES.map((o) => [o, ARM_Y + 0.22]), [0.16, PHONE_Y]]) {
          wires.push({ from: [a.x + Math.sin(a.heading) * off, ya + y, a.z + Math.cos(a.heading) * off], to: [b.x + Math.sin(b.heading) * off, yb + y, b.z + Math.cos(b.heading) * off], sag: span * SAG });
        }
      }
      let drops = 0;
      for (const dx of [-30, 0, 30]) for (const dz of [-30, 0, 30]) for (const home of homes.at(a.x + dx, a.z + dz)) {
        if (drops > 2 || served.has(home) || home.h > 11) continue;
        const end = nearestCorner(home.p, a.x, a.z);
        if (end.far > SERVICE_REACH || end.far < 4) continue;
        served.add(home);
        drops++;
        wires.push({ from: [a.x, ya + 7.4, a.z], to: [end.x, groundAt(end.x, end.z) + SERVICE_Y, end.z], sag: end.far * 0.03 });
      }
    }
  }
  return wires;
}

/** The corner of an outline nearest a point. */
function nearestCorner(p: readonly number[], x: number, z: number): { x: number; z: number; far: number } {
  let best = { x: p[0], z: p[1], far: Infinity };
  for (let i = 0; i + 1 < p.length; i += 2) {
    const far = Math.hypot(p[i] - x, p[i + 1] - z);
    if (far < best.far) best = { x: p[i], z: p[i + 1], far };
  }
  return best;
}

/** A point `t` (0 to 1) of the way along a hanging wire. */
export function alongWire({ from, to, sag }: Wire, t: number): [number, number, number] {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag * 4 * t * (1 - t), from[2] + (to[2] - from[2]) * t];
}

const WOOD = '#7a5a40', WOOD_DARK = '#6a4c36', GLASS = '#8fa7a0', STEEL = '#9da3a6';

/** What the wires hang from, across the top of a pole: a crossarm on two braces, and its glass insulators. Along z, as the lamp's arm is. */
export function crossarmShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.12, 0.14, 2.2, 0.13, ARM_Y - 0.07, 0), WOOD_DARK);
  for (const way of [-1, 1]) part.add(box(0.04, 0.05, 0.85, 0.13, 0, 0).rotateX(way * 0.7).translate(0, ARM_Y - 0.35, way * 0.36), STEEL);
  for (const z of ARM_WIRES) part.add(new THREE.CylinderGeometry(0.04, 0.07, 0.17, 6).translate(0.13, ARM_Y + 0.15, z), GLASS);
  return part.finish(8.5);
}

/** A plain wooden pole, as tall as the ones with a lamp. */
function plainPoleShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.12, 0.16, 8.4, 7).translate(0, 4.2, 0), WOOD);
  part.add(new THREE.ConeGeometry(0.13, 0.16, 7).translate(0, 8.48, 0), WOOD_DARK);
  return part.finish(8.5);
}

/** A transformer: a grey can hung on the side of the pole. */
function transformerShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.27, 0.25, 0.85, 9).translate(-0.42, 6.95, 0), STEEL);
  part.add(new THREE.CylinderGeometry(0.2, 0.28, 0.1, 9).translate(-0.42, 7.42, 0), '#858b8f');
  part.add(box(0.2, 0.1, 0.1, -0.15, 7.1, 0), '#6f7578');
  for (const z of [-0.1, 0.1]) part.add(new THREE.CylinderGeometry(0.025, 0.04, 0.2, 5).translate(-0.42, 7.56, z), GLASS);
  return part.finish(8.5);
}

/** A starling on a wire, a little big so you can spot it, facing +z. */
function birdShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.SphereGeometry(0.1, 6, 5).scale(0.85, 1.25, 1).rotateX(-0.25).translate(0, 0.13, 0), '#33323d');
  part.add(new THREE.SphereGeometry(0.065, 6, 4).translate(0, 0.28, 0.04), '#3f3d4c');
  part.add(new THREE.ConeGeometry(0.018, 0.07, 4).rotateX(Math.PI / 2).translate(0, 0.28, 0.13), '#d9a441');
  part.add(box(0.06, 0.02, 0.16, 0, 0, 0).rotateX(0.9).translate(0, 0.06, -0.12), '#2a2933');
  return part.finish(0.4);
}

export interface PowerLinePieces { mesh: THREE.InstancedMesh; spots: { x: number; z: number }[]; /** Its shape a long way off. */ far: () => THREE.BufferGeometry }

/** The poles' gear as instanced meshes (in block order, for `TownTiles`), and all the wires as one set of lines. */
export function buildPowerLines(lines: readonly PowerLine[], buildings: readonly MapBuilding[], groundAt: (x: number, z: number) => number): { pieces: PowerLinePieces[]; wires: THREE.LineSegments; birds: number; /** The poles with no lamp, for cars to bump off. */ plainPoles: LinePole[] } {
  const poles = inTileOrder(lines.flat()), wires = wiresOf(lines, buildings, groundAt);
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(painted);
  const upright = (x: number, y: number, z: number, heading: number) => new THREE.Matrix4().makeRotationY(heading).setPosition(x, y, z);
  const pieces: PowerLinePieces[] = [];
  const put = (name: string, shape: THREE.BufferGeometry, spots: readonly { x: number; z: number; y: number; heading: number }[]) => {
    const mesh = new THREE.InstancedMesh(shape, painted, spots.length);
    mesh.name = name;
    spots.forEach((s, i) => mesh.setMatrixAt(i, upright(s.x, s.y, s.z, s.heading)));
    // Only the poles themselves show from far off: the wires have faded out by then.
    pieces.push({ mesh, spots: [...spots], far: () => (name === 'power-pole' ? shape : NO_SHAPE) });
  };
  const stood = poles.map((p, i) => ({ ...p, y: groundAt(p.x, p.z), chance: seededRandom(hashString(`transformer:${Math.round(p.x)}:${Math.round(p.z)}:${i % 2}`))() }));
  put('power-pole', plainPoleShape(), stood.filter((p) => !p.lamp));
  put('power-crossarm', crossarmShape(), stood);
  put('power-transformer', transformerShape(), stood.filter((p) => p.chance < 0.3));
  // Starlings, in rows on a few of the top wires, all facing much the same way.
  const birds: { x: number; y: number; z: number; heading: number }[] = [];
  wires.forEach((wire, i) => {
    const rand = seededRandom(hashString(`starlings:${i}`));
    if (wire.sag < 0.5 || rand() > 0.07) return;
    const way = Math.atan2(wire.to[0] - wire.from[0], wire.to[2] - wire.from[2]) + Math.PI / 2;
    let t = 0.2 + rand() * 0.4;
    for (let n = 3 + Math.floor(rand() * 7); n > 0 && t < 0.9; n--, t += 0.008 + rand() * 0.02) {
      const [x, y, z] = alongWire(wire, t);
      birds.push({ x, y, z, heading: way + (rand() - 0.5) * 0.7 + (rand() < 0.15 ? Math.PI : 0) });
    }
  });
  put('starlings', birdShape(), inTileOrder(birds));
  return { pieces, wires: wireLines(wires), birds: birds.length, plainPoles: poles.filter((p) => !p.lamp) };
}

/** The wires, each a hanging curve, fading out with distance so the town isn't covered in hairlines. */
function wireLines(wires: readonly Wire[]): THREE.LineSegments {
  const positions: number[] = [];
  for (const wire of wires) {
    const pieces = wire.sag > 0.5 ? 8 : 4;
    for (let i = 0; i < pieces; i++) positions.push(...alongWire(wire, i / pieces), ...alongWire(wire, (i + 1) / pieces));
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({ color: '#2f2b33', transparent: true, depthWrite: false });
  patchShader(material, 'wires-fade', (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWireFar;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWireFar = length(mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWireFar;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 0.85 * (1.0 - smoothstep(60.0, 240.0, vWireFar));');
  });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.name = 'power-wires';
  mesh.raycast = () => {}; // never picked by taps or clicks
  return mesh;
}
