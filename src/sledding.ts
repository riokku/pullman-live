import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dodged, dodgePose, sizeUp, type Coming, type Dodge, type Pose } from './drive/dodge';
import { Part } from './drive/streetKit';
import { tiltOnGround } from './groundTilt';
import { NearAndFar } from './peopleDetail';
import { buildPeople, gestureArms, LIMB, peopleFinish, STRIDE, townspeople, walkCycle } from './peopleKit';
import { seededRandom } from './random';
import { RibbonBuilder } from './ribbons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { paintByInstance } from './trafficCars';
import { box } from './vehicleKit';
import { YARD_SHAPES } from './yardShapes';

/**
 * Sledding at Sunnyside Park (decision 0303): when there's snow, children and students sled down the
 * park's big south hill, where Pullman's families really go, and trudge back up with their sleds,
 * while parents watch. Decoration, like the traffic. 1 unit = 1 m, time in seconds.
 */

/** Where each run starts, at the top of the hill (x east, z south)... */
export const RUN_TOPS: readonly (readonly [number, number])[] = [[-1336, 352], [-1343, 353], [-1350, 354], [-1357, 353], [-1364, 352]];
/** ...the way they all go (radians, 0 towards +z: about due north, straight down the slope)... */
export const DOWNHILL = 3.2;
/** ...and how far it is to the bottom (metres). */
export const RUN_LENGTH = 46;
/** The last of it, where they drag their feet and stop (metres). */
const RUN_OUT = 9;
/** They walk back up this far to the side of their run (metres). */
export const WALK_BESIDE = 3.2;
/** One run has a jump built of snow, this far down it (metres). */
export const JUMP = { run: 2, at: 21, high: 0.5 } as const;
/** They're out between these hours. */
const HOURS = [9, 17] as const;
/** Further than this from the camera (metres), they aren't drawn. */
const SEEN_WITHIN = 800;
const GRAVITY = 9.8;
/** How much snow slows a sled: its rubbing (a share of gravity), its drag (per metre), and dragging feet (m/s²). */
const RUB = 0.045, DRAG = 0.035, FEET = 2.6;
/** How fast they hurry back up for another go (m/s). */
const CLIMBING = 1.75;

/** What someone with a sled is up to. */
export type Sledder = {
  phase: 'waiting' | 'sliding' | 'cheering' | 'climbing';
  /** seconds since this began */
  age: number;
  /** how far down the run they are (metres), and how fast they're going (m/s) */
  s: number;
  speed: number;
  /** how long they wait at the top this time (seconds) */
  wait: number;
};

/** Moves someone on by `dt` seconds, `slope` being how steeply the hill falls under them (metres per metre). `luck` (0 to 1) picks how long they wait next time; they don't set off until their run is `clear`. */
export function stepSledder(k: Sledder, dt: number, slope: number, luck: number, clear = true): void {
  const go = (phase: Sledder['phase']) => { k.phase = phase; k.age = 0; };
  k.age += dt;
  if (k.phase === 'waiting') {
    if (k.age >= k.wait && clear) { go('sliding'); k.speed = 1.2; }
  } else if (k.phase === 'sliding') {
    const braking = k.s > RUN_LENGTH - RUN_OUT ? FEET : 0;
    k.speed = Math.max(0.5, k.speed + (GRAVITY * (slope - RUB) - DRAG * k.speed * k.speed - braking) * dt);
    k.s = Math.min(RUN_LENGTH, k.s + k.speed * dt);
    if (k.s >= RUN_LENGTH || (k.s > RUN_LENGTH - 4 && k.speed <= 0.5)) { go('cheering'); k.speed = 0; }
  } else if (k.phase === 'cheering') {
    if (k.age >= 2.2) go('climbing');
  } else {
    k.speed = CLIMBING;
    k.s = Math.max(0, k.s - CLIMBING * dt);
    if (k.s === 0) { go('waiting'); k.speed = 0; k.wait = 1.5 + luck * 9; }
  }
}

/** Whether someone may set off: whoever else uses their run is well down it, or out of the way. */
export function runClear(others: readonly Pick<Sledder, 'phase' | 's'>[]): boolean {
  return others.every((o) => o.phase === 'waiting' || o.phase === 'climbing' || o.s > RUN_LENGTH / 2);
}

/** How high off the snow they fly (metres) `past` metres beyond the lip of the jump, going `speed`. */
export function flight(past: number, speed: number): number {
  const time = past / Math.max(speed, 1), up = 2.6;
  return past <= 0 ? 0 : Math.max(0, JUMP.high + up * time - (GRAVITY / 2) * time * time);
}

/** Whether they're out: in the snow, by day. */
export function sleddingWeather(snow: boolean, hour: number): boolean {
  return snow && hour >= HOURS[0] && hour < HOURS[1];
}

/** Everyone with a sled, in turn: who they are (see `tools/people/cast.mjs`), their sled, how they ride and the colour of their coat. */
const RIDERS = [
  { who: 'kid', sled: 'wood', coat: '#3c6e9f' }, { who: 'skipper', sled: 'saucer', coat: '#d1a43a' }, { who: 'shorts', sled: 'plastic', coat: '#9fb3c8' },
  { who: 'kid', sled: 'plastic', coat: '#c46f3c', flat: true }, { who: 'sophomore', sled: 'wood', coat: '#b84a4a' }, { who: 'pip', sled: 'saucer', coat: '#4f8a5b' },
  { who: 'skipper', sled: 'plastic', coat: '#6b5b95' }, { who: 'jules', sled: 'saucer', coat: '#c46f3c' }, { who: 'freshman', sled: 'wood', coat: '#4f8a5b' }, { who: 'kid', sled: 'saucer', coat: '#981e32' },
] as const;
type SledKind = (typeof RIDERS)[number]['sled'];
/** Parents and grandparents watching: whereabouts (metres across from the first run, and down it), and whether they clap. */
const WATCHERS = [
  { who: 'dad', across: -3.5, down: 1, claps: true, coat: '#4f8a5b' }, { who: 'nan', across: -4.9, down: 0.4, claps: false, coat: '#6b5b95' },
  { who: 'nurse', across: 31, down: 43, claps: true, coat: '#3c6e9f' }, { who: 'elder', across: 32.3, down: 42.2, claps: false, coat: '#5f7f5a' },
] as const;
const SNOWMEN = [[35, 38], [-7, 5]] as const;

/** A sled standing on the snow, its front along +z, with a cord to pull it by. */
const SLEDS: Record<SledKind, () => THREE.BufferGeometry> = {
  wood: () => built((p) => {
    for (const x of [-0.2, 0.2]) { p.add(box(0.045, 0.05, 1.05, x, 0, 0), '#d1463c'); p.add(box(0.045, 0.05, 0.3, 0, 0, 0).rotateX(-0.75).translate(x, 0.12, 0.6), '#d1463c'); }
    for (const x of [-0.18, 0, 0.18]) p.add(box(0.15, 0.03, 1.05, x, 0.16, 0), '#b07a4a');
    for (const z of [-0.35, 0.35]) p.add(box(0.44, 0.1, 0.06, 0, 0.05, z), '#8a5a36');
  }),
  saucer: () => built((p) => {
    p.add(new THREE.CylinderGeometry(0.46, 0.3, 0.14, 14, 1, true).translate(0, 0.09, 0), '#3f9fd0');
    p.add(new THREE.CylinderGeometry(0.31, 0.27, 0.03, 14).translate(0, 0.03, 0), '#2f86b4');
    p.add(new THREE.TorusGeometry(0.46, 0.025, 5, 16).rotateX(Math.PI / 2).translate(0, 0.16, 0), '#f5c443');
  }),
  plastic: () => built((p) => {
    p.add(box(0.5, 0.04, 1.15, 0, 0.01, 0), '#e8812c');
    for (const x of [-0.26, 0.26]) p.add(box(0.05, 0.15, 1.15, x, 0.01, 0), '#f59a3c');
    p.add(box(0.55, 0.05, 0.34, 0, 0, 0).rotateX(-0.9).translate(0, 0.13, 0.64), '#f59a3c');
    p.add(box(0.55, 0.14, 0.05, 0, 0.01, -0.57), '#f59a3c');
  }),
};
function built(build: (p: Part) => void): THREE.BufferGeometry { const p = new Part(); build(p); return p.finish(1); }
/** How high they sit on each (metres). */
const SEAT: Record<SledKind, number> = { wood: 0.24, saucer: 0.13, plastic: 0.12 };

/**
 * Lets an instanced material sit each instance on a sled (after `walkCycle` and before `gestureArms`): the
 * instance's `bend` third number is how far they've sat (0 to 1), legs stretched out in front, coat over them.
 */
function sitOnSled(material: THREE.Material): void {
  patchShader(material, 'sit-on-sled', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 bend;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float sledKind = floor(limb.w + 0.001);
bool sledLeg = sledKind > 0.5 && sledKind < 4.5;
float sledHip = sledLeg ? -1.3 * bend.z * give.x : 0.0;
float sledKnee = sledKind > 2.5 && sledKind < 4.5 ? -0.2 * bend.z * give.y : 0.0;
objectNormal = walkTurn(objectNormal, vec3(0.0), sledHip + sledKnee);`)
      .replace('#include <project_vertex>', `if (sledLeg) transformed = walkTurn(walkTurn(transformed, limb.xyz, sledKnee), limb.xyz + vec3(0.0, limb.w - sledKind, 0.0), sledHip);
else if (sledKind < 0.5 && give.z > 0.0) {
  // A coat's tails lie along their legs.
  float tail = max(0.0, limb.y - transformed.y) * bend.z;
  transformed.y += tail * 0.9;
  transformed.z = mix(transformed.z, max(transformed.z, 0.0) + tail * 0.75, bend.z);
}
#include <project_vertex>`);
  });
}

interface Someone { look: number; slot: number; x: number; z: number; face: number; steps: number; dodge: Dodge | null; luck: number }
interface Rider extends Someone, Sledder { run: number; sled: SledKind; sledSlot: number; flat: boolean; /** how far to the side they queue (metres) */ queue: number }

export class Sledding {
  readonly group = new THREE.Group();
  /** Put away, whatever the weather (for the invasion game). */
  away = false;
  /** The car you're driving, while you drive, for them to jump clear of. */
  carToDodge: Coming | null = null;
  private snow = false;
  private clock = 0;
  private readonly riders: Rider[] = [];
  private readonly watchers: (Someone & { claps: boolean })[] = [];
  private readonly everyone: (THREE.InstancedMesh | undefined)[] = [];
  private readonly hips: number[] = [];
  private readonly heights: number[] = [];
  private readonly detail: NearAndFar;
  private readonly sleds = new Map<SledKind, THREE.InstancedMesh>();
  private readonly rand = seededRandom(3032);
  private readonly m = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly pose: Pose = { ox: 0, oz: 0, up: 0, tip: 0, flip: 0, face: null, stamp: 0 };
  private readonly dx = Math.sin(DOWNHILL);
  private readonly dz = Math.cos(DOWNHILL);
  private readonly groundAt: (x: number, z: number) => number;

  constructor(private readonly terrain: Terrain, count: number = RIDERS.length, shadows = false) {
    this.group.name = 'sledding';
    this.groundAt = (x, z) => terrain.heightAt(x, z);
    const names = townspeople().map((p) => p.name), lookOf = (who: string) => Math.max(0, names.indexOf(who));
    const counts = names.map(() => 0), sleds: Record<SledKind, number> = { wood: 0, saucer: 0, plastic: 0 };
    const someone = (who: string): Someone => { const look = lookOf(who); return { look, slot: counts[look]++, x: 0, z: 0, face: 0, steps: this.rand() * 6.28, dodge: null, luck: this.rand() }; };
    RIDERS.slice(0, count).forEach((r, i) => {
      // They start spread out over the hill, some on their way down and some on their way up.
      const climbing = i % 2 > 0;
      this.riders.push({ ...someone(r.who), run: i % RUN_TOPS.length, sled: r.sled, sledSlot: sleds[r.sled]++, flat: 'flat' in r, queue: i < RUN_TOPS.length ? 0 : -1.6, phase: climbing ? 'climbing' : 'waiting', age: 0, s: climbing ? RUN_LENGTH * this.rand() : 0, speed: 0, wait: 0.5 + i * 0.9 });
    });
    for (const w of WATCHERS) {
      const [x, z] = this.onHill(0, w.down, -w.across);
      this.watchers.push({ ...someone(w.who), x, z, face: Math.atan2(RUN_TOPS[2][0] + this.dx * 20 - x, RUN_TOPS[2][1] + this.dz * 20 - z), claps: w.claps });
    }

    const cloth = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(cloth); peopleFinish(cloth); walkCycle(cloth); sitOnSled(cloth); gestureArms(cloth);
    buildPeople().forEach((shape, look) => {
      this.heights[look] = (shape.userData.height as number | undefined) ?? 1;
      if (!counts[look]) { shape.dispose(); return; }
      const limb = shape.getAttribute('limb');
      for (let i = 0; i < limb.count && !this.hips[look]; i++) if (Math.floor(limb.getW(i)) === LIMB.leftThigh) this.hips[look] = limb.getY(i);
      for (const [name, size] of [['stride', 2], ['gesture', 2], ['bend', 3]] as const) shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(counts[look] * size), size));
      this.everyone[look] = new THREE.InstancedMesh(shape, cloth, counts[look]);
    });
    const c = new THREE.Color();
    this.riders.forEach((r, i) => this.everyone[r.look]!.setColorAt(r.slot, c.set(RIDERS[i].coat)));
    this.watchers.forEach((w, i) => this.everyone[w.look]!.setColorAt(w.slot, c.set(WATCHERS[i].coat)));
    this.detail = new NearAndFar(this.everyone, buildPeople('near'), buildPeople('far'));
    this.detail.changeClothes();
    this.group.add(this.detail.group);

    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    paintedFinish(paint);
    for (const kind of Object.keys(sleds) as SledKind[]) {
      if (!sleds[kind]) continue;
      const mesh = new THREE.InstancedMesh(SLEDS[kind](), paint, sleds[kind]);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      this.sleds.set(kind, mesh);
      this.group.add(mesh);
    }
    this.group.add(this.tracks(), this.built(paint, shadows));
    this.group.traverse((o) => { o.raycast = () => {}; });
    this.setSeason(false);
  }

  /** Somewhere `down` the hill from the top of a run, `beside` it (metres to the west). */
  private onHill(run: number, down: number, beside = 0): [number, number] {
    const [x, z] = RUN_TOPS[run];
    return [x + this.dx * down + this.dz * beside, z + this.dz * down - this.dx * beside];
  }

  /** The snow packed down smooth and blue where they slide, and trodden where they climb. */
  private tracks(): THREE.Mesh {
    const ribbon = new RibbonBuilder(this.terrain), slid = new THREE.Color('#b9cde2'), trodden = new THREE.Color('#d2dbe6');
    RUN_TOPS.forEach((_, run) => {
      const line = (from: number, to: number, beside: number, sway: number) => Array.from({ length: 13 }, (_, i) => this.onHill(run, from + ((to - from) * i) / 12, beside + sway * Math.sin(i * 1.3 + run * 2))).flat();
      ribbon.add(line(-1, RUN_LENGTH + 1.5, 0, 0.12), 1.15, slid, 0.05);
      ribbon.add(line(1, RUN_LENGTH - 2, 0.9, 0.25), 0.3, slid, 0.045);
      ribbon.add(line(0, RUN_LENGTH, WALK_BESIDE, 0.3), 0.7, trodden, 0.045);
    });
    const packed = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    // Soft at its edges, and fading out at each end.
    patchShader(packed, 'packed-snow', (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 roadCoord;\nattribute float roadEnd;\nvarying vec2 vPacked;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPacked = vec2(roadCoord.y, roadEnd);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPacked;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(1.0, 0.45, abs(vPacked.x)) * smoothstep(0.0, 5.0, vPacked.y);');
    });
    const mesh = ribbon.build(packed);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** The jump, and two snowmen. */
  private built(paint: THREE.Material, shadows: boolean): THREE.Mesh {
    const [jx, jz] = this.onHill(JUMP.run, JUMP.at - 1.1), ramp = new Part();
    // A wedge of snow rising to its lip, packed smooth.
    const wedge = new THREE.BoxGeometry(1.9, JUMP.high + 0.5, 2.4, 4, 1, 4), at = wedge.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const up = (at.getZ(i) + 1.2) / 2.4, round = 1 - 0.25 * (at.getX(i) / 0.95) ** 2;
      if (at.getY(i) > 0) { at.setY(i, JUMP.high * up ** 1.4 * round); at.setX(i, at.getX(i) * 0.82); } else at.setY(i, -0.5);
    }
    ramp.add(wedge, '#ffffff');
    tiltOnGround(this.groundAt, jx, jz, this.dx, this.dz, 1, 0.8, this.q);
    const pieces = [ramp.finish(0.4).applyQuaternion(this.q).translate(jx, this.groundAt(jx, jz), jz)];
    for (const [across, down] of SNOWMEN) {
      const [x, z] = this.onHill(0, down, -across);
      pieces.push(YARD_SHAPES.snowman().rotateY(0.4).translate(x, this.groundAt(x, z) - 0.04, z));
    }
    const mesh = new THREE.Mesh(mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)))!, paint);
    mesh.castShadow = mesh.receiveShadow = shadows;
    return mesh;
  }

  setSeason(snow: boolean): void { this.snow = snow; }

  /** Dresses everyone for the weather (see `outdoors` in `peopleKit.ts`). */
  changeClothes(): void { this.detail.changeClothes(); }

  update(dt: number, hour: number, eye: THREE.Vector3): void {
    this.group.visible = !this.away && sleddingWeather(this.snow, hour) && Math.hypot(eye.x - RUN_TOPS[2][0], eye.z - RUN_TOPS[2][1] + 20) < SEEN_WITHIN;
    if (!this.group.visible) return;
    this.clock += dt;
    for (const r of this.riders) this.ride(r, dt);
    for (const w of this.watchers) {
      // Clapping and waving when someone comes flying down.
      const cheer = w.claps && this.riders.some((r) => r.phase === 'sliding' && r.s > 12) ? 1 : 0, clap = Math.sin(this.clock * 11 + w.luck * 6);
      this.stand(w, dt, w.x, w.z, w.face, { stride: 0, left: 0.12 + cheer * (1.25 + 0.14 * clap), right: 0.12 + cheer * (1.25 - 0.14 * clap) });
    }
    this.detail.update();
    for (const sled of this.sleds.values()) sled.instanceMatrix.needsUpdate = true;
  }

  private ride(r: Rider, dt: number): void {
    const [hx, hz] = this.onHill(r.run, r.s), slope = (this.groundAt(hx, hz) - this.groundAt(hx + this.dx * 2, hz + this.dz * 2)) / 2;
    // (Nobody carries on sledding while they're getting out of a car's way.)
    if (!r.dodge) stepSledder(r, dt, slope, this.rand(), r.phase !== 'waiting' || runClear(this.riders.filter((o) => o !== r && o.run === r.run)));
    const sliding = r.phase === 'sliding';
    // Round to the side to climb back up, and over to the top of the run again.
    const queue = r.queue * Math.max(0, 1 - r.s / 5), aside = queue + (r.phase === 'climbing' ? WALK_BESIDE * Math.min(1, r.age / 2.5, r.s / 3) : 0);
    const sway = sliding ? 0.16 * Math.sin(r.age * 2.1 + r.luck * 6) : 0;
    const [x, z] = this.onHill(r.run, r.s, aside + sway);
    if (!sliding || r.dodge) {
      const climbing = r.phase === 'climbing', face = climbing ? DOWNHILL + Math.PI + (r.age < 2.5 ? 0.8 : r.s < 3 ? -0.8 : 0) : DOWNHILL;
      if (climbing) r.steps += (CLIMBING * dt * Math.PI * 2) / (STRIDE * this.heights[r.look]);
      const joy = r.phase === 'cheering' ? 2.5 + 0.35 * Math.sin(r.age * 13) : 0;
      this.stand(r, dt, x, z, face, { stride: climbing ? 1 : 0, left: joy, right: climbing ? -0.55 : joy || 0.1, up: joy ? 0.12 * Math.abs(Math.sin(r.age * 7)) : 0 });
      // The sled comes along behind on its cord, or waits at their feet.
      const [sx, sz] = climbing ? [x - Math.sin(face) * 1.05, z - Math.cos(face) * 1.05] : this.onHill(r.run, r.s + 0.1, queue + 0.75);
      this.putSled(r, sx, sz, climbing ? face : DOWNHILL);
      return;
    }
    const past = r.run === JUMP.run ? r.s - JUMP.at : -1, ramp = past <= 0 && past > -2.3 && r.run === JUMP.run ? JUMP.high * ((past + 2.3) / 2.3) ** 1.4 : 0, up = ramp + flight(past, r.speed);
    const lift = this.putSled(r, x, z, DOWNHILL + sway * 0.8, up);
    // Sat on it holding on, arms flung up when it gets fast; or flat on their front, head first.
    const wave = Math.min(1, Math.max(0, (r.speed - 3.6) * 0.8)) * (r.luck > 0.35 || up > 0.2 ? 1 : 0);
    const size = this.hips[r.look] ?? 0.7;
    if (r.flat) this.own.makeRotationX(Math.PI / 2).setPosition(0, SEAT[r.sled] + 0.13, -size);
    else this.own.makeRotationX(-0.12).setPosition(0, SEAT[r.sled] + 0.1 - size, -0.2);
    this.m.makeRotationFromQuaternion(this.q).setPosition(x, lift, z).multiply(this.own);
    this.show(r, this.m, { stride: 0, left: r.flat ? 2.9 : 0.75 + 1.9 * wave, right: r.flat ? 2.9 : 0.75 + 1.9 * wave + 0.15 * wave * Math.sin(r.age * 9), sat: r.flat ? 0 : 1 });
    if (this.carToDodge && (r.dodge = sizeUp(x, z, this.carToDodge, r.luck))) r.face = DOWNHILL;
  }

  /** Puts someone's sled down facing `face`, `up` off the snow. Leaves the way it lies in `q`, and gives its height. */
  private putSled(r: Rider, x: number, z: number, face: number, up = 0): number {
    const y = tiltOnGround(this.groundAt, x, z, Math.sin(face), Math.cos(face), 0.6, 0.3, this.q) + up + 0.03;
    this.own.makeRotationFromQuaternion(this.q).setPosition(x, y, z);
    this.sleds.get(r.sled)!.setMatrixAt(r.sledSlot, this.own);
    return y;
  }

  /** Someone on their feet at (x, z), facing `face`: or jumping clear of the car you drive, or bumped by it. */
  private stand(k: Someone, dt: number, x: number, z: number, face: number, move: { stride: number; left: number; right: number; up?: number }): void {
    k.dodge ??= this.carToDodge && sizeUp(x, z, this.carToDodge, k.luck);
    let up = move.up ?? 0, tip = 0, { stride } = move, { left, right } = move, toward = face;
    if (k.dodge) {
      k.dodge.age += dt;
      const d = dodgePose(k.dodge, this.pose);
      x += d.ox; z += d.oz; up = d.up; tip = d.tip + d.flip; toward = d.face ?? face;
      stride = Math.max(stride, d.stamp);
      if (d.stamp) { k.steps += dt * 14; left = right = 0.5; }
      if (dodged(k.dodge)) k.dodge = null;
    }
    k.face += Math.atan2(Math.sin(toward - k.face), Math.cos(toward - k.face)) * Math.min(1, dt * 7);
    this.q.setFromAxisAngle(this.p.set(0, 1, 0), k.face);
    if (tip) this.q.multiply(this.turn.setFromAxisAngle(this.p.set(1, 0, 0), -tip));
    this.m.makeRotationFromQuaternion(this.q).setPosition(x, this.groundAt(x, z) + up, z);
    this.show(k, this.m, { stride, left, right, sat: 0 });
  }

  private show(k: Someone, at: THREE.Matrix4, move: { stride: number; left: number; right: number; sat: number }): void {
    const mesh = this.everyone[k.look]!;
    mesh.setMatrixAt(k.slot, at);
    (mesh.geometry.getAttribute('stride') as THREE.InstancedBufferAttribute).setXY(k.slot, k.steps % (Math.PI * 2), move.stride);
    (mesh.geometry.getAttribute('gesture') as THREE.InstancedBufferAttribute).setXY(k.slot, move.left, move.right);
    (mesh.geometry.getAttribute('bend') as THREE.InstancedBufferAttribute).setXYZ(k.slot, 0, 0, move.sat);
  }
}
