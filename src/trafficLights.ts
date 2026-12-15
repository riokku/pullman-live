import * as THREE from 'three';
import type { MapData, MapRoad } from './data';
import { Part } from './drive/streetKit';
import { paintedFinish } from './storybook';
import { box } from './vehicleKit';

/**
 * Pullman's traffic lights (decision 0064), at the 25 junctions and crossings OpenStreetMap marks
 * as signalled: along Grand Avenue, Main Street, Stadium Way, Bishop Boulevard and the rest. Each
 * way into a junction gets a grey metal pole on the far side, just behind the curb, with a mast
 * arm reaching out over its lanes and a black signal head hanging from it, facing the traffic
 * coming in. The lights take turns: green, amber, then red for one pair of ways in while the
 * other pair goes.
 */

/** One way into a signalled junction: which way it leads out (a unit direction) and how wide its street is. */
export interface Approach {
  dx: number;
  dz: number;
  w: number;
}

/** One signal pole: where it stands, which way its arm reaches, how far, and which turn its lights take (0 or 1). */
export interface SignalPole {
  x: number;
  z: number;
  /** Turning about the up axis: the arm reaches along local +z and the head faces local +x. */
  heading: number;
  reach: number;
  group: 0 | 1;
  /** Which junction it belongs to (the index of its signal), so each junction keeps its own time. */
  junction: number;
}

/** A road counts as meeting a signal if it passes this close (metres). */
const MEETS = 3;
/** Ways into a junction this close in direction (radians) are the same way in. */
const SAME_WAY = 0.35;
/** The pole stands this far behind the curb (metres). */
const BEHIND_CURB = 1.6;
/** Past the junction, this much beyond the widest crossing street's edge (metres). */
const PAST_JUNCTION = 2.5;
/** Two poles closer than this (metres) are one: two mapped signals can sit at one junction. */
const SAME_POLE = 4;
/** A pole keeps at least this much clear of every street's edge (metres). */
const CLEAR_OF_ROAD = 0.7;
/** How far a pole may step further past the junction (metres), and back from the curb, to find clear ground. */
const STEP_PAST = [0, 1, 2, 3, 4, 5, 6, 8];
const STEP_BACK = [0, 0.5, 1, 1.5, 2.5];
/** Streets and buildings within this distance of a junction (metres) are checked for room. */
const NEARBY = 45;
/** The arm's height above the ground at the pole (metres). */
export const ARM_HEIGHT = 5.8;

/** How long each light shows, in seconds: green, amber and an all-red pause, for each turn in a cycle. */
export const TIMING = { green: 20, amber: 4, allRed: 2 } as const;
/** One whole cycle: both turns. */
export const CYCLE = 2 * (TIMING.green + TIMING.amber + TIMING.allRed);

export type Light = 'green' | 'amber' | 'red';

/** Which light shows for a turn (0 or 1) at a moment in the cycle (seconds, any number: it wraps). */
export function lightAt(group: 0 | 1, seconds: number): Light {
  const half = TIMING.green + TIMING.amber + TIMING.allRed;
  const t = (((seconds - group * half) % CYCLE) + CYCLE) % CYCLE;
  if (t < TIMING.green) return 'green';
  if (t < TIMING.green + TIMING.amber) return 'amber';
  return 'red';
}

/** The ways into a signal at (x, z): each street that meets it, out along it in both directions (one where it ends). */
export function approaches(x: number, z: number, roads: readonly MapRoad[]): Approach[] {
  const found: Approach[] = [];
  const add = (ax: number, az: number, w: number) => {
    const len = Math.hypot(ax - x, az - z);
    if (len < 0.5) return;
    const dx = (ax - x) / len, dz = (az - z) / len;
    const same = found.find((a) => Math.acos(Math.min(1, a.dx * dx + a.dz * dz)) < SAME_WAY);
    if (same) same.w = Math.max(same.w, w);
    else found.push({ dx, dz, w });
  };
  for (const road of roads) {
    if (road.k === 'path') continue;
    const p = road.p, n = p.length / 2;
    for (let i = 0; i < n; i++) {
      // At a corner of the street: out along it both ways.
      if (Math.hypot(p[i * 2] - x, p[i * 2 + 1] - z) < MEETS) {
        if (i > 0) add(p[i * 2 - 2], p[i * 2 - 1], road.w);
        if (i < n - 1) add(p[i * 2 + 2], p[i * 2 + 3], road.w);
        break;
      }
      // Partway along a stretch: out to both its ends.
      if (i < n - 1) {
        const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3];
        const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
        const t = len2 ? ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2 : 0;
        if (t > 0 && t < 1 && Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < MEETS) {
          add(ax, az, road.w);
          add(bx, bz, road.w);
          break;
        }
      }
    }
  }
  return found;
}

/**
 * The signal poles: for each way into each signalled junction, one on the far side of the
 * junction, on the right of the traffic coming in, its arm reaching back over that traffic's lanes.
 * The ways in take turns in two groups: those lying along the first street, and those across it.
 */
export function signalPoles(map: Pick<MapData, 'roads' | 'signals'> & Partial<Pick<MapData, 'buildings'>>): SignalPole[] {
  const signals = map.signals ?? [];
  const poles: SignalPole[] = [];
  for (let s = 0; s + 1 < signals.length; s += 2) {
    const x = signals[s], z = signals[s + 1];
    const ways = approaches(x, z, map.roads);
    if (!ways.length) continue;
    const isClear = clearGround(x, z, map);
    const past = Math.max(...ways.map((a) => a.w / 2)) + PAST_JUNCTION;
    const first = ways[0];
    for (const way of ways) {
      // Traffic coming in along this way heads forward (fx, fz); its right is (-fz, fx).
      const fx = -way.dx, fz = -way.dz;
      const rx = -fz, rz = fx;
      const spot = findSpot(STEP_PAST, STEP_BACK, (more, back) => {
        const side = way.w / 2 + BEHIND_CURB + back;
        const px = x + fx * (past + more) + rx * side, pz = z + fz * (past + more) + rz * side;
        return isClear(px, pz) ? { px, pz, side } : null;
      });
      if (!spot || poles.some((p) => Math.hypot(p.x - spot.px, p.z - spot.pz) < SAME_POLE)) continue;
      // The arm reaches left (back over the lanes coming in), to the middle of them.
      const ax = -rx, az = -rz;
      poles.push({
        x: spot.px,
        z: spot.pz,
        heading: Math.atan2(ax, az),
        reach: spot.side - way.w / 4,
        group: Math.abs(way.dx * first.dx + way.dz * first.dz) > Math.SQRT1_2 ? 0 : 1,
        junction: s / 2,
      });
    }
  }
  return poles;
}

/** The first spot that works, trying the nearest steps first. */
function findSpot<T>(pasts: readonly number[], backs: readonly number[], tryAt: (more: number, back: number) => T | null): T | null {
  for (const more of pasts) {
    for (const back of backs) {
      const spot = tryAt(more, back);
      if (spot) return spot;
    }
  }
  return null;
}

/** A test for whether a pole near the junction at (x, z) stands clear of every street and outside every building. */
export function clearGround(
  x: number,
  z: number,
  map: Pick<MapData, 'roads'> & Partial<Pick<MapData, 'buildings'>>,
): (px: number, pz: number) => boolean {
  const near = (p: readonly number[]) => {
    for (let i = 0; i + 1 < p.length; i += 2) if (Math.abs(p[i] - x) < NEARBY && Math.abs(p[i + 1] - z) < NEARBY) return true;
    return false;
  };
  const roads = map.roads.filter((r) => r.k !== 'path' && near(r.p));
  const buildings = (map.buildings ?? []).filter((b) => near(b.p));
  return (px, pz) =>
    roads.every((r) => distanceToLine(px, pz, r.p) - r.w / 2 >= CLEAR_OF_ROAD) && !buildings.some((b) => insideRing(px, pz, b.p));
}

/** How far a point is from a line through flat points (metres). */
function distanceToLine(px: number, pz: number, p: readonly number[]): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], az = p[i + 1], dx = p[i + 2] - ax, dz = p[i + 3] - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
    best = Math.min(best, Math.hypot(px - ax - dx * t, pz - az - dz * t));
  }
  return best;
}

/** Whether a point is inside a ring of flat points. */
function insideRing(px: number, pz: number, p: readonly number[]): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 2; i + 1 < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if (zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const METAL = '#9aa0a4';
const METAL_DARK = '#73797d';
const HOUSING = '#26282a';
/** The lenses lit, and dark. */
export const LENS_COLOURS = {
  red: { on: '#ff4a3a', off: '#4a2420' },
  amber: { on: '#ffb12e', off: '#4a3a1e' },
  green: { on: '#3fe08a', off: '#1e3f2e' },
} as const;
const LENS_ORDER: readonly Light[] = ['red', 'amber', 'green'];
/** The lenses' heights below the arm (metres), top to bottom. */
const LENS_DROP = [0.32, 0.62, 0.92];
const HEAD_DEPTH = 0.26;

/** The pole, on the ground at the origin, with a cap and a bracket for the arm. */
export function poleShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.2, 0.22, 0.5, 10).translate(0, 0.25, 0), METAL_DARK);
  part.add(new THREE.CylinderGeometry(0.11, 0.14, ARM_HEIGHT + 0.6, 10, 1, true).translate(0, (ARM_HEIGHT + 0.6) / 2, 0), METAL);
  part.add(new THREE.SphereGeometry(0.11, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, ARM_HEIGHT + 0.6, 0), METAL);
  part.add(box(0.3, 0.4, 0.3, 0, ARM_HEIGHT - 0.2, 0), METAL_DARK);
  return part.finish(ARM_HEIGHT + 0.7);
}

/** The mast arm, one metre long out along +z (stretched to each pole's reach), rising a touch toward its end. */
export function armShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.06, 0.08, 1, 8).rotateX(Math.PI / 2).translate(0, ARM_HEIGHT, 0.5), METAL);
  return part.finish(ARM_HEIGHT + 0.7);
}

/** The signal head hanging under the arm's end: a black housing with a backplate, and hoods over its three lenses, facing +x. */
export function headShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(box(0.12, 0.14, 0.12, 0, ARM_HEIGHT - 0.12, 0), HOUSING);
  part.add(box(HEAD_DEPTH, 1.0, 0.36, 0, ARM_HEIGHT - 1.12, 0), HOUSING);
  part.add(box(0.04, 1.2, 0.56, -HEAD_DEPTH / 2 - 0.02, ARM_HEIGHT - 1.22, 0), HOUSING);
  for (const drop of LENS_DROP) {
    // A hood over each lens, open underneath.
    part.add(box(0.16, 0.04, 0.3, HEAD_DEPTH / 2 + 0.08, ARM_HEIGHT - drop + 0.13, 0), HOUSING);
  }
  return part.finish(ARM_HEIGHT + 0.7);
}

/** One lens, a round disc on the front (+x) of the head; `which` sets its height. */
export function lensShape(which: Light): THREE.BufferGeometry {
  const drop = LENS_DROP[LENS_ORDER.indexOf(which)];
  return new THREE.CircleGeometry(0.12, 14).rotateY(Math.PI / 2).translate(HEAD_DEPTH / 2 + 0.005, ARM_HEIGHT - drop, 0);
}

/** Where each pole's arm ends: the head hangs there. */
function armEnd(pole: SignalPole): THREE.Vector3 {
  return new THREE.Vector3(pole.x + Math.sin(pole.heading) * pole.reach, 0, pole.z + Math.cos(pole.heading) * pole.reach);
}

/** The traffic lights, ready to add to the scene. Call `update` each frame with the time in seconds. */
export class TrafficLights {
  readonly group = new THREE.Group();
  private readonly lenses: Record<Light, THREE.InstancedMesh>;
  private readonly shown: (Light | null)[];
  /** Each junction's own start in the cycle, so they don't all change together. */
  private readonly offsets: number[];
  private readonly on = new THREE.Color();
  private readonly off = new THREE.Color();

  constructor(readonly poles: readonly SignalPole[], groundAt: (x: number, z: number) => number) {
    this.group.name = 'traffic-lights';
    const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(painted);
    const turn = new THREE.Vector3(0, 1, 0);
    const placed = (x: number, z: number, heading: number, stretch = 1) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(turn, heading), new THREE.Vector3(1, 1, stretch));
    const at = (pole: SignalPole) => placed(pole.x, pole.z, pole.heading);
    // The head hangs at the arm's height above the ground at the pole, wherever the ground is under it.
    const atHead = (pole: SignalPole) => {
      const end = armEnd(pole);
      return new THREE.Matrix4().compose(
        new THREE.Vector3(end.x, groundAt(pole.x, pole.z), end.z), new THREE.Quaternion().setFromAxisAngle(turn, pole.heading), new THREE.Vector3(1, 1, 1),
      );
    };
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, name: string, matrices: THREE.Matrix4[], shadows: boolean) => {
      const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((m, k) => mesh.setMatrixAt(k, m));
      mesh.name = name;
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    add(poleShape(), painted, 'signal-pole', poles.map(at), true);
    add(armShape(), painted, 'signal-arm', poles.map((p) => placed(p.x, p.z, p.heading, p.reach)), true);
    add(headShape(), painted, 'signal-head', poles.map(atHead), true);
    // The lenses glow by themselves (no lighting), lit or dark.
    const lens = new THREE.MeshBasicMaterial({ toneMapped: false });
    const make = (which: Light) => {
      const mesh = add(lensShape(which), lens, `signal-lens-${which}`, poles.map(atHead), false);
      mesh.setColorAt(0, this.off);
      return mesh;
    };
    this.lenses = { red: make('red'), amber: make('amber'), green: make('green') };
    this.shown = poles.map(() => null);
    const junctions = Math.max(0, ...poles.map((p) => p.junction + 1));
    // Spread through the cycle by junction, steadily (the same each visit).
    this.offsets = Array.from({ length: junctions }, (_, j) => (j * 17.3) % CYCLE);
    this.update(0);
  }

  /** Shows each head's light for the moment `seconds` (any running clock). */
  update(seconds: number): void {
    let changed = false;
    this.poles.forEach((pole, k) => {
      const light = lightAt(pole.group, seconds + this.offsets[pole.junction]);
      if (this.shown[k] === light) return;
      this.shown[k] = light;
      changed = true;
      for (const which of LENS_ORDER) {
        const colours = LENS_COLOURS[which];
        this.lenses[which].setColorAt(k, which === light ? this.on.set(colours.on) : this.off.set(colours.off));
      }
    });
    if (changed) for (const which of LENS_ORDER) this.lenses[which].instanceColor!.needsUpdate = true;
  }
}
