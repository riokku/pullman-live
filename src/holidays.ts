import * as THREE from 'three';
import type { MapBuilding, MapRoad } from './data';
import { eavesOf } from './buildings';
import { DETAIL_TIME } from './details';
import { landmarkBuildings } from './landmarks';
import { merged, painted } from './drive/scenery';
import { hashString, seededRandom } from './random';
import type { Terrain } from './terrain';

/**
 * Holiday touches on the map, by Pullman's date (Chris's pick: on the whole
 * map, not just while driving). December first: string lights along the
 * eaves of houses and downtown shops that twinkle and glow after dark,
 * snowmen in front yards, and a big lit tree downtown at Main and Grand. Other holidays can
 * join `holidayFor` later.
 */
export type Holiday = 'december';

/** The holiday on a date in Pullman, if any. December's decorations are up from 1 December to 6 January. */
export function holidayFor(date: Date): Holiday | null {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')!.value);
  const day = Number(parts.find((p) => p.type === 'day')!.value);
  if (month === 12 || (month === 1 && day <= 6)) return 'december';
  return null;
}

/**
 * A holiday asked for in the address, to preview it on any date:
 * `?holiday=december`, or `?holiday=none` for no decorations. Undefined when
 * the address doesn't say, so the date decides.
 */
export function holidayPreview(search: string): Holiday | null | undefined {
  const asked = new URLSearchParams(search).get('holiday');
  if (asked === 'december') return 'december';
  if (asked === 'none') return null;
  return undefined;
}

/** Bulbs hang this far apart along the eaves (metres)... */
export const BULB_GAP = 0.7;
/** ...in swags this long, sagging this much in the middle. */
const SWAG = 2.4;
const SAG = 0.18;
/** This share of houses put lights up, and of downtown shops. */
export const HOUSES_LIT = 0.55;
export const SHOPS_LIT = 0.8;
/** Bulb colours: red, green, gold, blue and warm white. */
export const BULBS = ['#ff3b30', '#2fd158', '#ffc93c', '#2f8cff', '#fff1c9'];
const WARM_WHITE = 4;
/** One in this many lit houses has a snowman out front... */
const SNOWMAN_EVERY = 7;
/** ...this far out from the house (metres). */
const SNOWMAN_OUT = 3.2;
const MOST_SNOWMEN = 120;
/** The big tree stands downtown, in the first clear spot near where these two streets cross. */
const TREE_STREETS = [/^(East |West )?Main Street$/, /^(North |South )?Grand Avenue$/] as const;
const TREE_HEIGHT = 11;
/** In drive mode the car bumps off the tree this far from its trunk: its lowest branches, at bumper height (metres). */
export const TREE_RADIUS = 3.3;
/** A snowman is this wide around (metres), for the car to hit. */
export const SNOWMAN_RADIUS = 0.5;
/** A knocked tree rocks back to upright with this springiness and dies down at this rate. */
const TREE_SPRING = 30;
const TREE_SETTLE = 3.5;

export interface Bulbs {
  positions: Float32Array;
  colours: Float32Array;
  /** each bulb's own twinkle timing */
  phases: Float32Array;
}

/** A building that put its lights up: its outline (anticlockwise from above) and where its eaves are. */
export interface LitBuilding {
  ring: [number, number][];
  eaves: number;
  /** the eaves over each wall, where they differ */
  along?: number[];
  /** for a landmark model, whose roofs can be at several heights: `eaves` is only its main one */
  model?: true;
}

/** How high a model's roof is over a spot, or null where it has none. */
export type RoofAt = (x: number, z: number) => number | null;

/** Where to look for the roof behind a stretch of lights: this far in from the wall (metres), past a parapet or a wall set back a little. */
const ROOF_BEHIND = [0.1, 0.35, 0.8];
/** A roof this much lower than the main one brings the lights down with it (metres). */
const LOWER_ROOF = 0.4;
/** Anything lower than this over the ground is a step, a walk or a planter, not a roof (metres). */
const LOWEST_ROOF = 2;

/**
 * Which buildings put lights up: about half the houses and most downtown shops, the same ones every year.
 * Buildings in `skip` (landmark models) are left out unless `roofs` gives the height of their model's
 * roof edge, so the lights hang on the model's own roof line rather than the plain block's.
 */
export function litBuildings(buildings: readonly MapBuilding[], terrain: Pick<Terrain, 'heightAt'>, skip: ReadonlySet<number> = new Set(),
  roofs: ReadonlyMap<number, number> = new Map()): LitBuilding[] {
  const lit: LitBuilding[] = [];
  buildings.forEach((building, index) => {
    if (skip.has(index) && !roofs.has(index)) return;
    const shop = building.k === 'retail';
    if (!shop && building.k !== 'house' && building.k !== 'detached' && building.k !== 'semidetached_house' && building.k !== 'residential') return;
    const chance = (hashString(`lights:${building.p.slice(0, 4).join(',')}`) % 1000) / 1000;
    if (chance >= (shop ? SHOPS_LIT : HOUSES_LIT)) return;
    const shape = eavesOf(building, terrain as Terrain);
    const roof = roofs.get(index);
    if (shape) lit.push(roof === undefined ? { ring: shape.ring, eaves: shape.eaves, ...(shape.along && { along: shape.along }) } : { ring: shape.ring, eaves: roof, model: true });
  });
  return lit;
}

/**
 * Bulbs along the eaves of each lit building, in sagging swags, just out
 * from the wall. Each house picks a look: many colours, all warm white, or
 * all one colour. On a landmark model, `roofAt` brings them down to its lower
 * roofs, and leaves them off where it has no roof at all.
 */
export function eavesBulbs(lit: readonly LitBuilding[], random: () => number = seededRandom(12), roofAt?: RoofAt): Bulbs {
  const positions: number[] = [], colours: number[] = [], phases: number[] = [];
  const colour = new THREE.Color();
  for (const { ring, eaves, along: byWall, model } of lit) {
    const look = random();
    const one = Math.floor(random() * BULBS.length) % BULBS.length;
    let along = 0, n = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
      const length = Math.hypot(x1 - x0, z1 - z0);
      if (length < 0.01) continue;
      // Out from the wall (the ring runs anticlockwise from above).
      const ox = -(z1 - z0) / length * 0.12, oz = (x1 - x0) / length * 0.12;
      let top: number | null = byWall?.[i] ?? eaves;
      for (let t = BULB_GAP / 2, k = 0; t < length; t += BULB_GAP, n++, k++) {
        const s = (along + t) % SWAG;
        const which = look < 0.5 ? n % BULBS.length : look < 0.8 ? WARM_WHITE : one;
        const x = x0 + (x1 - x0) * (t / length), z = z0 + (z1 - z0) * (t / length), phase = random() * Math.PI * 2;
        // Measuring takes a moment, so every other bulb hangs level with the one before (at most one goes a bulb's gap past the roof).
        if (model && roofAt && k % 2 === 0) top = topBehind(roofAt, eaves, x, z, -ox / 0.12, -oz / 0.12);
        if (top === null) continue;
        colour.set(BULBS[which]);
        positions.push(x + ox, top - 0.08 - SAG * Math.sin(Math.PI * s / SWAG), z + oz);
        colours.push(colour.r, colour.g, colour.b);
        phases.push(phase);
      }
      along += length;
    }
  }
  return { positions: new Float32Array(positions), colours: new Float32Array(colours), phases: new Float32Array(phases) };
}

/** How high lights hang at a spot on a model's wall: its main roof edge, or the roof right behind if that's lower (inwards is unit nx, nz). */
function topBehind(roofAt: RoofAt, eaves: number, x: number, z: number, nx: number, nz: number): number | null {
  let top: number | null = null;
  for (const back of ROOF_BEHIND) {
    const roof = roofAt(x + nx * back, z + nz * back);
    if (roof === null) continue;
    if (roof >= eaves - LOWER_ROOF) return eaves;
    if (top === null || roof > top) top = roof;
  }
  return top;
}

/** Where snowmen stand: out in front of one in every few lit houses, on clear ground, facing out. */
export function snowmanSpots(lit: readonly LitBuilding[], clear: (x: number, z: number) => boolean): { x: number; z: number; heading: number }[] {
  const spots: { x: number; z: number; heading: number }[] = [];
  lit.forEach(({ ring }, i) => {
    if (i % SNOWMAN_EVERY !== 3 || spots.length >= MOST_SNOWMEN || ring.length < 3) return;
    // Out from the middle of the longest wall.
    let best = 0, bestLength = 0;
    for (let j = 0; j < ring.length; j++) {
      const [x0, z0] = ring[j], [x1, z1] = ring[(j + 1) % ring.length];
      const length = Math.hypot(x1 - x0, z1 - z0);
      if (length > bestLength) { best = j; bestLength = length; }
    }
    const [x0, z0] = ring[best], [x1, z1] = ring[(best + 1) % ring.length];
    const nx = -(z1 - z0) / bestLength, nz = (x1 - x0) / bestLength;
    const x = (x0 + x1) / 2 + nx * SNOWMAN_OUT, z = (z0 + z1) / 2 + nz * SNOWMAN_OUT;
    if (clear(x, z)) spots.push({ x, z, heading: Math.atan2(nx, nz) });
  });
  return spots;
}

/** Where two streets cross (or come closest): the point on the first nearest to any corner of the second, or null if either is missing. */
export function crossing(roads: readonly MapRoad[], first: RegExp, second: RegExp): { x: number; z: number } | null {
  const named = (name: RegExp) => roads.filter((r) => r.n && name.test(r.n));
  const corners = named(second).flatMap((r) => {
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < r.p.length; i += 2) out.push([r.p[i], r.p[i + 1]]);
    return out;
  });
  let best: { x: number; z: number } | null = null, bestAway = Infinity;
  for (const road of named(first)) {
    for (let i = 0; i + 3 < road.p.length; i += 2) {
      const ax = road.p[i], az = road.p[i + 1], dx = road.p[i + 2] - ax, dz = road.p[i + 3] - az;
      const length2 = dx * dx + dz * dz || 1;
      for (const [px, pz] of corners) {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / length2));
        const x = ax + dx * t, z = az + dz * t;
        const away = Math.hypot(px - x, pz - z);
        if (away < bestAway) { bestAway = away; best = { x, z }; }
      }
    }
  }
  return best;
}

/** Spots that must be clear around the tree's trunk, so its lowest branches (3.8 m wide) don't hang over a road or into a building. */
const ROOM = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4) * 4.5, Math.cos(i * Math.PI / 4) * 4.5])];

/** Where the big tree goes: the first clear spot near Main Street and Grand Avenue, downtown, looking further out until there's room. */
export function treeSpot(roads: readonly MapRoad[], clear: (x: number, z: number) => boolean): { x: number; z: number } | null {
  const corner = crossing(roads, ...TREE_STREETS);
  if (!corner) return null;
  for (let r = 10; r <= 70; r += 4) {
    for (let a = 0; a < 16; a++) {
      const x = corner.x + Math.sin((a / 16) * Math.PI * 2) * r, z = corner.z + Math.cos((a / 16) * Math.PI * 2) * r;
      // Room for the whole tree, not just its trunk.
      if (ROOM.every(([dx, dz]) => clear(x + dx, z + dz))) return { x, z };
    }
  }
  return null;
}

/**
 * Which standing snowmen a car's circle (centre cx, cz, `radius`) touches:
 * their numbers in `spots`. `down` marks the ones already knocked over.
 */
export function snowmenHit(spots: readonly { x: number; z: number }[], down: ReadonlySet<number>, cx: number, cz: number, radius: number): number[] {
  const hit: number[] = [];
  spots.forEach((s, i) => {
    if (!down.has(i) && Math.hypot(s.x - cx, s.z - cz) < radius + SNOWMAN_RADIUS) hit.push(i);
  });
  return hit;
}

/** What drive mode can bump into and smash among the decorations (only while they're up). */
export interface FestiveThings {
  /** The big tree, as a circle the car bumps off, if it's up. */
  readonly tree: { x: number; z: number; r: number } | null;
  /** Standing snowmen the car's circle touches (their numbers). */
  snowmenAt(cx: number, cz: number, radius: number): number[];
  /** Where snowman `i` stands. */
  snowman(i: number): { x: number; y: number; z: number };
  /** Knocks snowman `i` over (it vanishes in a burst of snow). */
  knockSnowman(i: number): void;
  /** Rocks the tree away from the car: (nx, nz) points from the tree towards the car; `strength` is 0 to 1. */
  rockTree(nx: number, nz: number, strength: number): void;
  /** Builds every snowman back up, when you stop driving. */
  putBack(): void;
}

/** Bulbs spiralling down the big tree, from just under the star to its lowest branches. */
export function treeBulbs(x: number, y: number, z: number, random: () => number = seededRandom(5)): Bulbs {
  const positions: number[] = [], colours: number[] = [], phases: number[] = [];
  const colour = new THREE.Color();
  const turns = 7, count = 260;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const height = TREE_HEIGHT * (0.92 - 0.8 * t);
    const radius = 0.25 + 3.3 * t;
    const angle = t * turns * Math.PI * 2;
    colour.set(BULBS[i % BULBS.length]);
    positions.push(x + Math.sin(angle) * radius, y + height, z + Math.cos(angle) * radius);
    colours.push(colour.r, colour.g, colour.b);
    phases.push(random() * Math.PI * 2);
  }
  return { positions: new Float32Array(positions), colours: new Float32Array(colours), phases: new Float32Array(phases) };
}

/** A snowman standing on the origin, facing +z: three snowballs, a carrot nose, coal eyes, a hat, a scarf and stick arms. */
function snowmanShape(): THREE.BufferGeometry {
  const snow = '#f4f7fb';
  return merged([
    painted(new THREE.IcosahedronGeometry(0.48, 1).translate(0, 0.42, 0), snow),
    painted(new THREE.IcosahedronGeometry(0.35, 1).translate(0, 1.07, 0), snow),
    painted(new THREE.IcosahedronGeometry(0.25, 1).translate(0, 1.55, 0), snow),
    painted(new THREE.ConeGeometry(0.05, 0.26, 6).rotateX(Math.PI / 2).translate(0, 1.55, 0.34), '#f07f22'),
    painted(new THREE.BoxGeometry(0.06, 0.06, 0.04).translate(0.09, 1.63, 0.22), '#1d1d1f'),
    painted(new THREE.BoxGeometry(0.06, 0.06, 0.04).translate(-0.09, 1.63, 0.22), '#1d1d1f'),
    painted(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 7).translate(0, 1.32, 0), '#c8102e'),
    painted(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 10).translate(0, 1.76, 0), '#1d1d1f'),
    painted(new THREE.CylinderGeometry(0.17, 0.18, 0.3, 10).translate(0, 1.92, 0), '#1d1d1f'),
    painted(new THREE.BoxGeometry(0.62, 0.04, 0.04).rotateZ(0.45).translate(0.5, 1.22, 0), '#5a3e2b'),
    painted(new THREE.BoxGeometry(0.62, 0.04, 0.04).rotateZ(-0.45).translate(-0.5, 1.22, 0), '#5a3e2b'),
  ]);
}

/** The big tree: a trunk, three tiers of dark green, and a gold star on top. */
function bigTreeShape(): THREE.BufferGeometry {
  const green = '#2f6b3f';
  return merged([
    painted(new THREE.CylinderGeometry(0.4, 0.5, 1.6, 7).translate(0, 0.8, 0), '#5a3e2b'),
    painted(new THREE.ConeGeometry(3.8, 4.6, 9).translate(0, 3.4, 0), green),
    painted(new THREE.ConeGeometry(2.9, 3.9, 9).translate(0, 5.9, 0), '#356f44'),
    painted(new THREE.ConeGeometry(1.9, 3.4, 9).translate(0, 8.4, 0), green),
    painted(new THREE.OctahedronGeometry(0.55).scale(1, 1.2, 0.45).translate(0, TREE_HEIGHT - 0.25, 0), '#ffcf3a'),
  ]);
}

/** Bulbs that twinkle a little, show as small coloured dots by day (fading out far away) and glow after dark. */
export function bulbPoints(bulbs: Bulbs, night: { value: number }, scale: { value: number }, size: number): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(bulbs.positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(bulbs.colours, 3));
  geometry.setAttribute('phase', new THREE.BufferAttribute(bulbs.phases, 1));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms: { uNight: night, uScale: scale, uTime: DETAIL_TIME, uSize: { value: size } },
    vertexShader: `
      uniform float uScale, uNight, uTime, uSize;
      attribute vec3 color;
      attribute float phase;
      varying vec3 vColour;
      varying float vShow;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float twinkle = 0.75 + 0.25 * sin(uTime * 2.2 + phase);
        vColour = color * twinkle;
        // By day, bulbs far off would only speckle the town: fade them out with distance.
        vShow = mix(smoothstep(700.0, 250.0, -mv.z), 1.0, uNight);
        // After dark, even far-off bulbs stay big enough to twinkle across town.
        gl_PointSize = max(mix(1.5, 2.6, uNight), uSize * (1.0 + 1.6 * uNight) * projectionMatrix[1][1] * uScale / -mv.z);
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec3 vColour;
      varying float vShow;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(1.0, 0.55, d * (1.0 + 1.6 * uNight));
        float glow = smoothstep(1.0, 0.0, d) * uNight;
        float a = (core + glow * 0.55) * vShow;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColour * (1.0 + glow), a);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/**
 * The decorations on the map: built the first time a holiday comes round
 * (or is previewed), and shown only while it lasts.
 */
export class HolidayDecorations implements FestiveThings {
  readonly group = new THREE.Group();
  private spots: { x: number; z: number; heading: number }[] = [];
  private readonly down = new Set<number>();
  private snowmen: THREE.InstancedMesh | null = null;
  private bigTree: THREE.Mesh | null = null;
  /** The tree's lean (radians) and how fast it's rocking, about a level axis across the knock. */
  private lean = 0;
  private leanRate = 0;
  private readonly leanAxis = new THREE.Vector3(1, 0, 0);
  private readonly m = new THREE.Matrix4();
  private readonly night = { value: 0 };
  private built = false;
  private holiday: Holiday | null = null;
  private checkedAt = -Infinity;
  /** Landmark models' roof-edge heights, by building, once the models have loaded. */
  private roofs: ReadonlyMap<number, number> = new Map();
  /** The town's buildings, those models included, to measure their lower roofs on. */
  private town: THREE.Mesh | null = null;
  private eavesLights: THREE.Points | null = null;

  /**
   * `clear(x, z)` says if a spot is open ground (no road, no building), for snowmen and the tree.
   * `scale` is the shared point-size uniform (half the drawing height in pixels).
   * `preview` is a holiday asked for in the address (see `holidayPreview`).
   */
  constructor(
    private readonly buildings: readonly MapBuilding[],
    private readonly roads: readonly MapRoad[],
    private readonly terrain: Terrain,
    private readonly clear: (x: number, z: number) => boolean,
    private readonly scale: { value: number },
    private readonly preview: Holiday | null | undefined = undefined,
  ) {
    this.group.name = 'holiday-decorations';
    this.group.visible = false;
  }

  /** The holiday being shown, if any. */
  get showing(): Holiday | null {
    return this.group.visible ? this.holiday : null;
  }

  get tree(): { x: number; z: number; r: number } | null {
    const tree = this.bigTree;
    return tree && this.group.visible ? { x: tree.position.x, z: tree.position.z, r: TREE_RADIUS } : null;
  }

  snowmenAt(cx: number, cz: number, radius: number): number[] {
    return this.group.visible ? snowmenHit(this.spots, this.down, cx, cz, radius) : [];
  }

  snowman(i: number): { x: number; y: number; z: number } {
    const { x, z } = this.spots[i];
    return { x, y: this.terrain.heightAt(x, z), z };
  }

  knockSnowman(i: number): void {
    if (!this.snowmen || this.down.has(i)) return;
    this.down.add(i);
    this.snowmen.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    this.snowmen.instanceMatrix.needsUpdate = true;
  }

  rockTree(nx: number, nz: number, strength: number): void {
    // Tipped away from the car: about the level line across the knock.
    this.leanAxis.set(nz, 0, -nx).normalize();
    this.leanRate -= 0.15 + 0.4 * strength;
  }

  /**
   * The landmark models have loaded: string lights go on them too, along each model's roof edge.
   * The snowmen stay where they were, so they never jump about.
   */
  lightLandmarks(roofs: ReadonlyMap<number, number>, town: THREE.Mesh): void {
    this.roofs = roofs;
    this.town = town;
    if (this.built) this.hangEavesLights();
  }

  putBack(): void {
    if (!this.snowmen) return;
    for (const i of this.down) this.placeSnowman(i);
    this.down.clear();
    this.snowmen.instanceMatrix.needsUpdate = true;
  }

  /** Call each frame with the map's date and time and how dark it is (0 day to 1 night). */
  update(date: Date, night: number, dt = 0): void {
    this.night.value = night;
    this.rock(dt);
    // The date barely changes: look it up every few seconds, not every frame.
    const now = performance.now();
    if (now - this.checkedAt > 5000) {
      this.checkedAt = now;
      this.holiday = this.preview !== undefined ? this.preview : holidayFor(date);
      if (this.holiday && !this.built) this.build();
      this.group.visible = this.holiday === 'december';
    }
  }

  /** The tree springs back upright after a knock, rocking a little less each time. */
  private rock(dt: number): void {
    const tree = this.bigTree;
    if (!tree || (this.lean === 0 && this.leanRate === 0) || dt <= 0) return;
    this.leanRate += (-TREE_SPRING * this.lean - TREE_SETTLE * this.leanRate) * dt;
    this.lean += this.leanRate * dt;
    if (Math.abs(this.lean) < 1e-4 && Math.abs(this.leanRate) < 1e-3) this.lean = this.leanRate = 0;
    tree.quaternion.setFromAxisAngle(this.leanAxis, this.lean);
  }

  /** Looks straight down on the town for the roof over a spot. */
  private roofFinder(town: THREE.Mesh): RoofAt {
    const ray = new THREE.Raycaster();
    ray.firstHitOnly = true;
    ray.ray.direction.set(0, -1, 0);
    return (x, z) => {
      const ground = this.terrain.heightAt(x, z);
      ray.ray.origin.set(x, ground + 200, z);
      const top = ray.intersectObject(town, false)[0]?.point.y;
      return top === undefined || top < ground + LOWEST_ROOF ? null : top;
    };
  }

  /** The string lights on every lit building, landmark models included once their roofs are known. */
  private hangEavesLights(): void {
    if (this.eavesLights) {
      this.group.remove(this.eavesLights);
      this.eavesLights.geometry.dispose();
      (this.eavesLights.material as THREE.Material).dispose();
    }
    const lit = litBuildings(this.buildings, this.terrain, new Set(landmarkBuildings([...this.buildings])), this.roofs);
    const eaves = this.eavesLights = bulbPoints(eavesBulbs(lit, undefined, this.town ? this.roofFinder(this.town) : undefined), this.night, this.scale, 0.22);
    eaves.name = 'holiday-lights';
    this.group.add(eaves);
  }

  private placeSnowman(i: number): void {
    const s = this.spots[i];
    this.snowmen!.setMatrixAt(i, this.m.compose(
      new THREE.Vector3(s.x, this.terrain.heightAt(s.x, s.z) - 0.05, s.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.heading),
      new THREE.Vector3(1, 1, 1),
    ));
  }

  private build(): void {
    this.built = true;
    const lit = litBuildings(this.buildings, this.terrain, new Set(landmarkBuildings([...this.buildings])));
    this.hangEavesLights();

    const spots = this.spots = snowmanSpots(lit, this.clear);
    const snowmen = this.snowmen = new THREE.InstancedMesh(snowmanShape(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), Math.max(1, spots.length));
    snowmen.name = 'holiday-snowmen';
    snowmen.castShadow = true;
    spots.forEach((_, i) => this.placeSnowman(i));
    snowmen.count = spots.length;
    snowmen.computeBoundingSphere();
    this.group.add(snowmen);

    const spot = treeSpot(this.roads, this.clear);
    if (spot) {
      const y = this.terrain.heightAt(spot.x, spot.z) - 0.1;
      const tree = new THREE.Mesh(bigTreeShape(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      tree.name = 'holiday-tree';
      tree.position.set(spot.x, y, spot.z);
      tree.castShadow = true;
      // The lights hang on the tree, so they rock with it when it's knocked.
      const bulbs = bulbPoints(treeBulbs(0, 0, 0), this.night, this.scale, 0.3);
      bulbs.name = 'holiday-tree-lights';
      tree.add(bulbs);
      this.bigTree = tree;
      this.group.add(tree);
    }
  }
}
