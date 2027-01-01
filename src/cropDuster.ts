import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import { Part } from './drive/streetKit';
import { seededRandom } from './random';
import type { Season } from './seasons';
import { fieldRectangle } from './sportsFields';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { box } from './vehicleKit';
import { cropFields, FALLOW, fallowFrom, isCanola, ringArea } from './wheatFields';

/**
 * The crop duster (decision 0320). On spring days a yellow spray plane works one of the town's wheat
 * fields: low along a row with a mist behind it, up over the end, round, and back down on another.
 */

/** How far apart its rows are, how low it sprays, how high it turns (m), and how fast it flies (m/s). */
export const SWATH = 20, LOW = 4.5, HIGH = 42, SPEED = 38;
/** How far apart the points of its way are (m), and how far either side it looks for higher ground. */
const STEP = 6, LOOK = 10;
/** At most about this many buildings (sheds and all) within reach of its turns. */
const FEW_BUILDINGS = 60;
/** The hours it flies, in Pullman. */
const HOURS = { from: 6, to: 19 } as const;

/** One point of its way: where, how high, which way it's heading, how far it leans, and whether it's spraying. */
export interface Flying { x: number; y: number; z: number; heading: number; pitch: number; lean: number; spraying: boolean }

/** The field it works: the nearest to town that's in wheat in spring (not canola, for the bees' sake), long enough to fly, and out in the country, so it isn't turning over people's roofs. */
export function sprayedField(map: Pick<MapData, 'areas' | 'buildings'>): FlatPoints | null {
  const good = cropFields(map).filter(({ area, seed }) => fallowFrom(seed) > FALLOW.spring && !isCanola(seed) && ringArea(area.p) > 90_000)
    .map(({ area }) => ({ p: area.p, ...fieldRectangle(area.p) })).filter(({ length, width }) => length > 380 && width > 200 && width < 700)
    .filter(({ x, z, length, width }) => map.buildings.filter(({ p }) => Math.hypot(p[0] - x, p[1] - z) < (length + width) / 2 + 60).length < FEW_BUILDINGS);
  good.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  return good[0]?.p ?? null;
}

/**
 * Its whole way, a loop. It flies a racetrack, as the real ones do: a row in one half of the field, then
 * back along one in the other half, so each turn is a wide one.
 */
export function flightOver(ring: FlatPoints, terrain: Pick<Terrain, 'heightAt'>): Flying[] {
  const { x, z, dx, dz, length, width } = fieldRectangle(ring), half = Math.floor((width / 2 - SWATH / 2) / SWATH), flat: [number, number, boolean][] = [];
  const at = (u: number, v: number, spraying: boolean) => flat.push([x + dx * u - dz * v, z + dz * u + dx * v, spraying]);
  const end = length / 2 - 15;
  // Half a turn from row `a` to row `b`, past the end that `way` points to.
  const round = (a: number, b: number, way: 1 | -1) => {
    const r = Math.abs(b - a) / 2, n = Math.ceil(Math.PI * r / STEP);
    for (let i = 1; i < n; i++) { const t = Math.PI * i / n; at(way * (end + Math.sin(t) * r), (a + b) / 2 + Math.cos(t) * (a - b) / 2, false); }
  };
  const near = (i: number) => -width / 2 + SWATH / 2 + i * SWATH, far = (i: number) => near(i) + half * SWATH;
  for (let i = 0; i < half; i++) {
    for (let u = -end; u <= end; u += STEP) at(u, near(i), true);
    round(near(i), far(i), 1);
    for (let u = end; u >= -end; u -= STEP) at(u, far(i), true);
    round(far(i), near((i + 1) % half), -1);
  }
  const n = flat.length, wrap = (i: number) => (i + n * 4) % n;
  // Over the highest ground a little way either side, then smoothed over the same stretch: never into a hill.
  const over = flat.map(([px, pz, spraying]) => terrain.heightAt(px, pz) + (spraying ? LOW : HIGH));
  const highest = over.map((_, i) => { let most = -Infinity; for (let k = -LOOK; k <= LOOK; k++) most = Math.max(most, over[wrap(i + k)]); return most; });
  const smooth = (from: number[], reach: number) => from.map((_, i) => { let sum = 0; for (let k = -reach; k <= reach; k++) sum += from[wrap(i + k)]; return sum / (2 * reach + 1); });
  const ys = smooth(smooth(highest, LOOK / 2), LOOK / 2);
  const headings = flat.map((_, i) => { const a = flat[wrap(i - 1)], b = flat[wrap(i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); });
  // It leans into a turn: as far as its speed asks for, and no further than a storybook plane would.
  const leans = smooth(headings.map((_, i) => {
    const d = headings[wrap(i + 1)] - headings[wrap(i - 1)], rate = Math.atan2(Math.sin(d), Math.cos(d)) / (2 * STEP) * SPEED;
    return THREE.MathUtils.clamp(Math.atan(rate * SPEED / 9.8), -1, 1);
  }), 5);
  return flat.map(([px, pz, spraying], i) => ({
    x: px, z: pz, y: ys[i], heading: headings[i], lean: leans[i],
    pitch: Math.atan2(ys[wrap(i + 1)] - ys[wrap(i - 1)], 2 * STEP),
    spraying: spraying && inside(ring, px, pz) && ys[i] - terrain.heightAt(px, pz) < 16,
  }));
}

function inside(ring: FlatPoints, x: number, z: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) odd = !odd;
  }
  return odd;
}

/** Whether it's out: on a dry spring day, in daylight. */
export function dusterOut(season: Season, wet: boolean, date: Date): boolean {
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23' }).format(date));
  return season === 'spring' && !wet && hour >= HOURS.from && hour < HOURS.to;
}

const YELLOW = '#f2b91d', BLUE = '#2f5d8c', DARK = '#33353a', GLASS = '#8fc3cf', WHITE = '#f4efe2';

/** The plane, flying along +z: a long nose, a high cockpit, low wings with spray bars behind them, and its tail wheel down. */
export function dusterShape(): THREE.BufferGeometry {
  const part = new Part();
  const tube = (r0: number, r1: number, long: number, y: number, z: number, colour: string) => part.add(new THREE.CylinderGeometry(r1, r0, long, 10).rotateX(Math.PI / 2).translate(0, y, z), colour);
  tube(0.72, 0.56, 1.5, 0, 4.35, YELLOW);
  tube(0.78, 0.72, 2.9, 0, 2.15, YELLOW);
  tube(0.3, 0.78, 5.2, 0, -1.9, YELLOW);
  tube(0.3, 0.14, 0.55, 0, 5.3, WHITE);
  // The blue flash down its side.
  for (const x of [-1, 1]) part.add(new THREE.BoxGeometry(0.06, 0.26, 6.4).rotateY(x * 0.045).translate(x * 0.72, 0.1, 1.2), BLUE);
  // The cockpit, high up behind the nose so the pilot can see the ground, with the pilot in a white helmet and red scarf.
  part.add(new THREE.CylinderGeometry(0.42, 0.66, 1.05, 8).scale(0.95, 1, 1.5).translate(0, 1.05, 0.1), GLASS);
  part.add(new THREE.BoxGeometry(0.72, 0.12, 1.25).translate(0, 1.6, 0.1), YELLOW);
  part.add(new THREE.SphereGeometry(0.27, 8, 6).translate(0, 1.2, 0.35), WHITE);
  part.add(new THREE.TorusGeometry(0.2, 0.08, 5, 8).rotateX(Math.PI / 2).translate(0, 0.94, 0.35), '#c8102e');
  // The wings: tilted up a touch, with blue tips, and the spray bar along the back of each.
  for (const x of [-1, 1]) {
    part.add(new THREE.BoxGeometry(7.2, 0.24, 1.75).rotateZ(x * 0.06).translate(x * 3.9, -0.22, 1.3), YELLOW);
    part.add(new THREE.BoxGeometry(0.9, 0.25, 1.76).rotateZ(x * 0.06).translate(x * 7.3, -0.01, 1.3), BLUE);
    part.add(new THREE.BoxGeometry(6, 0.09, 0.09).rotateZ(x * 0.06).translate(x * 3.9, -0.62, 0.15), DARK);
    for (let k = 1; k < 7; k++) part.add(new THREE.BoxGeometry(0.07, 0.26, 0.09).translate(x * (0.8 + k * 0.88), -0.74 + k * 0.05, 0.1), DARK);
    // Main wheels on their legs, the tail's wings and the exhaust stacks.
    part.add(new THREE.BoxGeometry(0.14, 1, 0.3).rotateZ(x * 0.35).translate(x * 1.15, -0.85, 1.9), YELLOW);
    part.add(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 10).rotateZ(Math.PI / 2).translate(x * 1.35, -1.35, 1.9), DARK);
    part.add(new THREE.BoxGeometry(2.3, 0.14, 1).translate(x * 1.3, 0.2, -4.1), YELLOW);
    part.add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 6).rotateX(1.1).translate(x * 0.66, 0.1, 3.5), DARK);
  }
  part.add(box(0.14, 1.75, 1.1, 0, 0.2, -4.2), YELLOW);
  part.add(box(0.15, 0.6, 1.11, 0, 1.35, -4.2), BLUE);
  part.add(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8).rotateZ(Math.PI / 2).translate(0, -0.5, -4.2), DARK);
  return part.finish(2);
}

/** The propeller, turning about z at the origin. */
export function propellerShape(): THREE.BufferGeometry {
  const part = new Part();
  for (let i = 0; i < 3; i++) {
    part.add(new THREE.BoxGeometry(0.2, 1.35, 0.06).translate(0, 0.8, 0).rotateZ(i * 2 * Math.PI / 3), DARK);
    part.add(new THREE.BoxGeometry(0.21, 0.24, 0.07).translate(0, 1.38, 0).rotateZ(i * 2 * Math.PI / 3), WHITE);
  }
  return part.finish(1.5);
}

/** How many slices of mist trail behind, how often there's a new one (s), and how long it hangs (s). */
const SLICES = 64, EVERY = 0.07, HANGS = (SLICES - 2) * EVERY;
/** Across a slice: how far out from the middle, how far below the spray bar, and how thick. The edges fade away to nothing. */
const ACROSS: readonly (readonly [number, number, number])[] = [[-9.5, -3.6, 0], [-8, -1.2, 0.5], [-5, 0, 0.8], [0, 0.3, 0.55], [5, 0, 0.8], [8, -1.2, 0.5], [9.5, -3.6, 0]];

/** The mist behind it: one long soft sheet, hanging down at the sides, that spreads, sinks and thins as it's left behind. */
export class Mist {
  readonly mesh: THREE.Mesh;
  private readonly slices: { x: number; y: number; z: number; heading: number; age: number; thick: number }[] = [];
  private readonly positions = new THREE.BufferAttribute(new Float32Array(SLICES * ACROSS.length * 3), 3);
  private readonly colours = new THREE.BufferAttribute(new Float32Array(SLICES * ACROSS.length * 4).fill(1), 4);
  private readonly random = seededRandom(320);

  constructor() {
    const geometry = new THREE.BufferGeometry(), index: number[] = [], w = ACROSS.length;
    for (let i = 0; i + 1 < SLICES; i++) for (let k = 0; k + 1 < w; k++) { const a = i * w + k; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    geometry.setAttribute('position', this.positions).setAttribute('color', this.colours).setIndex(index);
    this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#f4f8f5', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.name = 'crop-mist';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  clear(): void { this.slices.length = 0; this.mesh.visible = false; }

  /** Moves it all on by `dt`. The newest slice stays at the plane, `thick` being whether it's spraying. */
  update(dt: number, at: { x: number; y: number; z: number; heading: number }, spraying: boolean): void {
    for (const s of this.slices) s.age += dt;
    const first = this.slices[0];
    // (The newest is carried along by the plane until it's time to leave it behind.)
    if (!first || first.age >= EVERY) { this.slices.unshift({ ...at, age: 0, thick: 0 }); this.slices.length = Math.min(this.slices.length, SLICES); }
    Object.assign(this.slices[0], at, { thick: spraying ? 0.65 + this.random() * 0.35 : 0 });
    this.mesh.visible = this.slices.some(({ thick, age }) => thick > 0 && age < HANGS);
    if (!this.mesh.visible) return;
    for (let i = 0, v = 0; i < SLICES; i++) {
      const s = this.slices[Math.min(i, this.slices.length - 1)], share = Math.min(s.age / HANGS, 1), c = Math.cos(s.heading), n = Math.sin(s.heading);
      const wide = 0.72 + share * 0.6, fade = s.thick * (1 - share) ** 1.2 * 0.9;
      for (const [out, down, thick] of ACROSS) {
        this.positions.setXYZ(v, s.x + c * out * wide + share * 5, s.y + down * (0.35 + share) - share * 1.6, s.z - n * out * wide + share * 2);
        this.colours.setW(v++, thick * fade);
      }
    }
    this.positions.needsUpdate = this.colours.needsUpdate = true;
  }
}

/** The plane at work, for the scene. */
export class CropDuster {
  readonly group = new THREE.Group();
  readonly plane = new THREE.Group();
  private readonly propeller: THREE.Mesh;
  private readonly mist = new Mist();
  private along = 0;
  private hidden = false;
  private out = false;
  private asked = Infinity;

  constructor(readonly way: readonly Flying[], shadows: boolean) {
    const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(painted);
    const body = new THREE.Mesh(dusterShape(), painted);
    this.propeller = new THREE.Mesh(propellerShape(), painted);
    this.propeller.position.z = 5.25;
    body.castShadow = shadows;
    this.plane.add(body, this.propeller);
    this.plane.scale.setScalar(1.15);
    this.plane.rotation.order = 'YXZ';
    this.group.name = 'crop-duster';
    this.group.add(this.plane, this.mist.mesh);
    this.group.traverse((o) => { o.raycast = () => {}; }); // never picked by taps or clicks
    this.group.visible = false;
  }

  /** Puts it away, whatever the day (in the food fight). */
  set away(away: boolean) { this.hidden = away; }

  /** Every frame: on along its way, spraying where it's low over the field. It asks whether it's `out` once a second. */
  update(dt: number, out: () => boolean): void {
    if ((this.asked += dt) > 1) { this.asked = 0; this.out = out(); }
    const flying = this.out && !this.hidden && this.way.length > 1;
    if (this.group.visible && !flying) this.mist.clear();
    this.group.visible = flying;
    if (!flying) return;
    this.along = (this.along + SPEED * dt / STEP) % this.way.length;
    const i = Math.floor(this.along), t = this.along - i, a = this.way[i], b = this.way[(i + 1) % this.way.length], mix = (p: number, q: number) => p + (q - p) * t;
    const turn = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)), heading = a.heading + turn * t;
    this.plane.position.set(mix(a.x, b.x), mix(a.y, b.y), mix(a.z, b.z));
    this.plane.rotation.set(-mix(a.pitch, b.pitch), heading, -mix(a.lean, b.lean));
    this.propeller.rotation.z += dt * 23;
    const { x, y, z } = this.plane.position;
    this.mist.update(dt, { x: x - Math.sin(heading) * 1, y: y - 0.8, z: z - Math.cos(heading) * 1, heading }, a.spraying);
  }
}
