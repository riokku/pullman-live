import * as THREE from 'three';
import { footprint } from './buildings';
import { CURB_WIDTH } from './curbs';
import type { MapData, MapRoad } from './data';
import { NIGHT_UNIFORM, type OwnLamps } from './dayNight';
import { Part } from './drive/streetKit';
import { distanceToRing, type FrontDoor, pointInRing } from './houseKit';
import { LONGEST, WALK_WIDTH } from './frontWalks';
import { distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import { inTileOrder } from './townTiles';
import type { Bulb } from './turningCircles';
import { box } from './vehicleKit';

/**
 * The town's street lights. They were glowing points over the streets at night, with nothing holding
 * them up. Most of Pullman's neighbourhood street lights are a lamp on an arm out from a wooden
 * utility pole, so each light now has one: a brown pole just behind the curb and its sidewalk, a grey
 * arm reaching out over the street, and a grey lamp head at its end whose lens lights up at night.
 * In the neighbourhoods built since 1975 the pole is a slim grey metal one instead.
 * See docs/decisions/0052-street-light-poles.md and 0058, and 0188 for the simpler ones far off.
 */

/** One street light: where its glow is, and the pole holding it (none on a bridge). */
export interface StreetLight {
  x: number;
  z: number;
  pole: { x: number; z: number; heading: number } | null;
}

/** One light every this many metres along a street, on alternate sides. */
export const SPACING = { major: 38, minor: 60 } as const;
/** The pole stands this far behind the curb (metres): behind a sidewalk right at the curb. */
export const POLE_BEHIND_CURB = 2.1;
/** The lamp head hangs this far out from the pole, towards the street (metres). */
export const ARM_REACH = 2.1;
/** The middle of the lamp's lens, above the ground at the pole (metres). */
export const LENS_HEIGHT = 7;
/** A pole stands at least this far from another street's or path's edge, a building, or a tree trunk (metres). */
export const CLEARANCE = { street: 0.5, path: 0.3, building: 0.5, trunk: 0.8 } as const;
/** A pole stands at least this far from the side of a house's front walk (metres). */
const CLEAR_OF_WALKS = 0.3;
/** How far along the street a pole may move to find a clear spot (metres), nearest first. */
const NUDGES = [0, 3, -3, 6, -6, 9, -9];

/** Whether a pole can stand at (x, z) beside street number `own`, whose middle line is nearest at (cx, cz). */
export type RoomForPole = (x: number, z: number, own: number, cx: number, cz: number) => boolean;

/**
 * Where there's room for a pole: clear of every other street, the buildings, the trees, the houses'
 * front walks and driveways, and the dead ends' round bulbs (see `streetLightPlaces` for what each is).
 */
export function roomForPoles(
  map: Pick<MapData, 'roads' | 'buildings'>, trunks: readonly { x: number; z: number }[] = [], doors: readonly FrontDoor[] = [],
  driveways: readonly { x0: number; z0: number; x1: number; z1: number; width: number }[] = [],
  bulbs: readonly Pick<Bulb, 'x' | 'z' | 'r' | 'sidewalk'>[] = [],
): RoomForPole {
  const others = stretchGrid(map.roads.map((r, owner) => ({
    p: r.p, half: r.w / 2 + (r.k === 'path' ? CLEARANCE.path : CURB_WIDTH + CLEARANCE.street), owner,
  })));
  // The buildings by their boxes (each outline worked out only if a pole comes near it).
  const m = CLEARANCE.building;
  const outlines = new SpatialGrid<{ p: readonly number[]; ring: [number, number][] | null; minX: number; minZ: number; maxX: number; maxZ: number }>(25);
  for (const b of map.buildings) {
    if (b.p.length < 6) continue;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let k = 0; k + 1 < b.p.length; k += 2) {
      if (b.p[k] < minX) minX = b.p[k];
      if (b.p[k] > maxX) maxX = b.p[k];
      if (b.p[k + 1] < minZ) minZ = b.p[k + 1];
      if (b.p[k + 1] > maxZ) maxZ = b.p[k + 1];
    }
    outlines.add(minX - m, minZ - m, maxX + m, maxZ + m, { p: b.p, ring: null, minX: minX - m, minZ: minZ - m, maxX: maxX + m, maxZ: maxZ + m });
  }
  // The trunks, each filed in its own grid square: a pole looks in the squares round it.
  const trees = new SpatialGrid<{ x: number; z: number }>(10);
  for (const t of trunks) trees.add(t.x, t.z, t.x, t.z, t);
  const reach = CLEARANCE.trunk;
  const nearTrunk = (x: number, z: number): boolean => {
    for (const dx of [-reach, reach]) {
      for (const dz of [-reach, reach]) if (trees.at(x + dx, z + dz).some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < reach * reach)) return true;
    }
    return false;
  };
  // Each door's walk, as far out as a walk can go; the street it reaches cuts it short (below).
  const walks = stretchGrid(doors.map((d, owner) => ({ p: [d.x, d.z, d.x + d.nx * LONGEST, d.z + d.nz * LONGEST], half: WALK_WIDTH / 2 + CLEAR_OF_WALKS, owner })));
  // On a walk: across it from the door, and on the door's side of the street's middle (cx, cz).
  const onWalk = (x: number, z: number, cx: number, cz: number): boolean => walks.at(x, z).some((s) => {
    if (distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) >= s.half) return false;
    return (s.x0 - cx) * (x - cx) + (s.z0 - cz) * (z - cz) > 0;
  });
  const ways = stretchGrid(driveways.map((d, owner) => ({ p: [d.x0, d.z0, d.x1, d.z1], half: d.width / 2 + CLEAR_OF_WALKS, owner })));
  const inBulb = (x: number, z: number): boolean => bulbs.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + CURB_WIDTH + (b.sidewalk ? POLE_BEHIND_CURB : CLEARANCE.street));
  return (x, z, own, cx, cz) => {
    if (others.at(x, z).some((s) => s.owner !== own && distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half)) return false;
    if (inBulb(x, z) || nearTrunk(x, z) || onWalk(x, z, cx, cz)) return false;
    if (ways.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half)) return false;
    for (const o of outlines.at(x, z)) {
      if (x < o.minX || x > o.maxX || z < o.minZ || z > o.maxZ) continue;
      o.ring ??= footprint([...o.p]);
      if (pointInRing([x, z], o.ring) || distanceToRing([x, z], o.ring) < CLEARANCE.building) return false;
    }
    return true;
  };

}

/**
 * Where the street lights are: one every 38 m along the major streets and every 60 m along the
 * minor ones, on alternate sides, except where a street has lamps of its own (downtown Main).
 * Each light's pole goes just behind the curb, moved along a little where something's in the way;
 * where nothing nearby is clear, that light is left out. A pole keeps off the front walk from a
 * house to the street on its own side.
 *
 * @param trunks tree trunks (the lidar survey's and the street trees)
 * @param doors the houses' front doors, each with its walk running straight out to the street
 * @param driveways the stretches of the driveways traced from photos: no pole stands in one
 * @param bulbs the round ends of the dead-end streets: a pole stands clear of the asphalt, the curb and the sidewalk round it
 */
export function streetLightPlaces(
  map: Pick<MapData, 'roads' | 'buildings'>, own?: OwnLamps, trunks: readonly { x: number; z: number }[] = [], doors: readonly FrontDoor[] = [],
  driveways: readonly { x0: number; z0: number; x1: number; z1: number; width: number }[] = [],
  bulbs: readonly Pick<Bulb, 'x' | 'z' | 'r' | 'sidewalk'>[] = [],
): StreetLight[] {
  const clear = roomForPoles(map, trunks, doors, driveways, bulbs);
  const lights: StreetLight[] = [];
  map.roads.forEach((road, index) => {
    if (road.k !== 'major' && road.k !== 'minor') return;
    const every = SPACING[road.k];
    let carry = every / 2, flip = 1;
    const p = road.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.01) continue;
      const dx = (bx - ax) / length, dz = (bz - az) / length;
      const nx = -dz, nz = dx;
      for (let s = carry; s < length; s += every) {
        // Alternate sides of the street, like real street lights.
        const side = flip;
        flip = -flip;
        const light = lightBeside(road, ax + dx * s, az + dz * s, dx, dz, nx * side, nz * side, (px, pz, cx, cz) => clear(px, pz, index, cx, cz));
        if (light && !own?.covers(road, light.x)) lights.push(light);
      }
      carry = (carry - length) % every;
      if (carry < 0) carry += every;
    }
  });
  return lights;
}

/**
 * The light beside a street at (x, z) on its middle line, on the side (ox, oz) points to: its pole
 * behind the curb, moved along the street (dx, dz) to the nearest clear spot, and its glow at the
 * end of the arm. A bridge's lights keep their glow over the railing, with no pole.
 */
function lightBeside(road: MapRoad, x: number, z: number, dx: number, dz: number, ox: number, oz: number, clear: (x: number, z: number, cx: number, cz: number) => boolean): StreetLight | null {
  if (road.b) return { x: x + ox * (road.w / 2 + 1.5), z: z + oz * (road.w / 2 + 1.5), pole: null };
  const out = road.w / 2 + CURB_WIDTH + POLE_BEHIND_CURB;
  for (const along of NUDGES) {
    const px = x + dx * along + ox * out, pz = z + dz * along + oz * out;
    if (!clear(px, pz, x + dx * along, z + dz * along)) continue;
    // The arm reaches back towards the street.
    return { x: px - ox * ARM_REACH, z: pz - oz * ARM_REACH, pole: { x: px, z: pz, heading: Math.atan2(-ox, -oz) } };
  }
  return null;
}

/** The survey's trees (five numbers each: x, z, height, radius, evergreen) as trunks on the map. */
export function trunksOf(numbers: readonly number[]): { x: number; z: number }[] {
  const trunks: { x: number; z: number }[] = [];
  for (let i = 0; i + 4 < numbers.length; i += 5) trunks.push({ x: numbers[i], z: numbers[i + 1] });
  return trunks;
}

const POLE = '#7a5a40';
const POLE_TOP = '#6a4c36';
const METAL = '#9a9ea2';
const HEAD = '#b7bbbd';
const LENS = '#f3eedf';

const METAL_POLE = '#8e9498';
const METAL_FOOT = '#6c7276';

/** What a light's pole is: a wooden utility pole, or a slim metal one (on the newer streets). */
export type PoleKind = 'wood' | 'metal';

/** The pole, its arm and the lamp head, standing on the ground at the origin with the arm out along +z. */
export function streetLightShape(kind: PoleKind = 'wood'): THREE.BufferGeometry {
  const part = new Part();
  if (kind === 'wood') {
    // A tapered wooden pole, with a dark cap on top.
    part.add(new THREE.CylinderGeometry(0.12, 0.16, 8.4, 8).translate(0, 4.2, 0), POLE);
    part.add(new THREE.ConeGeometry(0.13, 0.16, 8).translate(0, 8.48, 0), POLE_TOP);
  } else {
    // A slim, smooth grey metal pole on a darker foot, with a rounded cap, a little shorter than a utility pole.
    part.add(new THREE.CylinderGeometry(0.075, 0.11, 7.7, 10, 1, true).translate(0, 3.85, 0), METAL_POLE);
    part.add(new THREE.CylinderGeometry(0.15, 0.17, 0.45, 10).translate(0, 0.225, 0), METAL_FOOT);
    part.add(new THREE.SphereGeometry(0.15, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.5, 0.7, 0.5).translate(0, 7.7, 0), METAL_POLE);
  }
  // The arm: a bracket on the pole, a gently rising pipe out over the street, and a brace under it.
  part.add(box(0.16, 0.34, 0.14, 0, 7.05, 0.15), METAL);
  const pipe = new THREE.CylinderGeometry(0.045, 0.05, ARM_REACH, 6).rotateX(Math.PI / 2 - 0.08);
  part.add(pipe.translate(0, 7.25 + Math.sin(0.08) * ARM_REACH / 2, ARM_REACH / 2), METAL);
  const brace = new THREE.CylinderGeometry(0.03, 0.03, 0.95, 5).rotateX(Math.PI / 2 - 0.75);
  part.add(brace.translate(0, 6.95, 0.38), METAL);
  // The lamp head: a rounded shell, longer than it is wide, tipped a little up at its far end.
  const head = new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.62, 0.55, 1.15);
  part.add(head.rotateX(-0.06).translate(0, LENS_HEIGHT + 0.08 + Math.sin(0.08) * ARM_REACH, ARM_REACH - 0.05), HEAD);
  return part.finish(8.5);
}

/** A tube of `sides` flat sides that looks as wide on average, from all round, as a `like`-sided one with these radii. Open at the ends. */
function slimTube(top: number, bottom: number, length: number, sides: number, like: number): THREE.BufferGeometry {
  // Seen from all round, a shape is on average as wide as the distance round it divided by pi.
  const same = (like * Math.sin(Math.PI / like)) / (sides * Math.sin(Math.PI / sides));
  return new THREE.CylinderGeometry(top * same, bottom * same, length, sides, 1, true);
}

/**
 * The same light for blocks far off, where the pole is about a pixel wide: four-sided, with a plain
 * arm and head, and without the bracket, the brace and the metal pole's foot. As tall, as wide on
 * average and in the same colours. The head is as long as the full one and covers all of it from
 * above, so the lens under it (always drawn in full) shows no more than it does near by.
 */
export function farStreetLightShape(kind: PoleKind = 'wood'): THREE.BufferGeometry {
  const part = new Part();
  const wood = kind === 'wood';
  const [tall, top, bottom, like, cap, capWidth] = wood ? [8.4, 0.12, 0.16, 8, 0.16, 0.13] : [7.7, 0.075, 0.11, 10, 0.105, 0.075];
  part.add(slimTube(top, bottom, tall, 4, like).translate(0, tall / 2, 0), wood ? POLE : METAL_POLE);
  part.add(slimTube(0, capWidth, cap, 4, like).translate(0, tall + cap / 2, 0), wood ? POLE_TOP : METAL_POLE);
  const pipe = slimTube(0.045, 0.05, ARM_REACH, 3, 6).rotateX(Math.PI / 2 - 0.08);
  part.add(pipe.translate(0, 7.25 + Math.sin(0.08) * ARM_REACH / 2, ARM_REACH / 2), METAL);
  // Six sides instead of ten, their flat sides as far out as the full head's.
  const head = new THREE.SphereGeometry(0.38 * Math.cos(Math.PI / 10) / Math.cos(Math.PI / 6), 6, 2, 0, Math.PI * 2, 0, Math.PI / 2);
  // Only wider and longer, not taller.
  head.scale(0.62, 0.55 * Math.cos(Math.PI / 6) / Math.cos(Math.PI / 10), 1.15);
  part.add(head.rotateX(-0.06).translate(0, LENS_HEIGHT + 0.08 + Math.sin(0.08) * ARM_REACH, ARM_REACH - 0.05), HEAD);
  return part.finish(8.5);
}

/** The lamp head's lens, underneath it: it lights up warm after dark. */
export function lensShape(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.2, 0.23, 0.06, 10).scale(1, 1, 1.7).translate(0, LENS_HEIGHT + 0.05 + Math.sin(0.08) * ARM_REACH, ARM_REACH - 0.05);
}

/** One kind of piece (wooden poles, metal poles or lenses): the mesh of them all, in block order, and what `TownTiles` needs to draw it. */
export interface StreetLightPieces {
  mesh: THREE.InstancedMesh;
  /** The poles they stand at, in the mesh's order. */
  spots: { x: number; z: number }[];
  /** The simpler shape for blocks far off. The lenses have none: they look the same at every distance. */
  far?: () => THREE.BufferGeometry;
}

/**
 * Every light's pole, arm and head as instanced meshes (wooden poles and metal ones), and their
 * lenses as another. Each is in block order, for `TownTiles` to draw a block at a time.
 *
 * @param kindAt what the pole at (x, z) is: wooden unless given
 */
export function buildStreetLightPoles(
  lights: readonly StreetLight[], groundAt: (x: number, z: number) => number, kindAt: (x: number, z: number) => PoleKind = () => 'wood',
): { group: THREE.Group; pieces: StreetLightPieces[] } {
  const poles = inTileOrder(lights.flatMap((l) => (l.pole ? [l.pole] : [])));
  const matrixOf = ({ x, z, heading }: (typeof poles)[number]) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, groundAt(x, z), z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
    new THREE.Vector3(1, 1, 1),
  );
  const group = new THREE.Group();
  group.name = 'street-light-poles';
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(painted);
  const lens = new THREE.MeshLambertMaterial({ color: LENS, flatShading: true });
  patchShader(lens, 'street-light-lens', (shader) => {
    shader.uniforms.uLensNight = NIGHT_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLensNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * uLensNight;');
  });
  const wooden = poles.filter(({ x, z }) => kindAt(x, z) === 'wood');
  const metal = poles.filter(({ x, z }) => kindAt(x, z) === 'metal');
  const farWooden = farStreetLightShape('wood'), farMetal = farStreetLightShape('metal');
  const pieces: StreetLightPieces[] = [];
  for (const [geometry, material, name, shadows, spots, far] of [
    [streetLightShape('wood'), painted, 'street-light-pole', true, wooden, () => farWooden],
    [streetLightShape('metal'), painted, 'street-light-metal-pole', true, metal, () => farMetal],
    [lensShape(), lens, 'street-light-lens', false, poles, undefined],
  ] as const) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach((pole, k) => mesh.setMatrixAt(k, matrixOf(pole)));
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
    pieces.push({ mesh, spots, far });
  }
  return { group, pieces };
}
