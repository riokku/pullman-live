import * as THREE from 'three';
import type { MapData } from './data';
import type { Terrain } from './terrain';
import type { Busyness } from './busyness';
import { seededRandom } from './random';
import { buildPeople, gestureArms, peopleFinish, STRIDE, walkCycle } from './peopleKit';
import { NearAndFar } from './peopleDetail';
import { paintByInstance } from './trafficCars';
import { paintedFinish } from './storybook';
import {
  angleTo, catcherAt, circleOf, discAt, findGatherings, flightTime, laughing, listenFace, Neighbours, newThrow,
  PICK_UP, startTalk, stepTalk, talkingHands, throwingArm, throwTime, THROW_APART, FETCH_SPEED,
  type Gathering, type Place, type Talk, type Throw,
} from './gatherings';
import { FRISBEE_CALLS, GROUP_TALK } from './drive/chatter';
import { canBeBumped, dodged, dodgePose, sizeUp, type Dodge, type Pose, type Startle } from './drive/dodge';
import type { PlayerCar } from './drive/traffic';

/** How many circles chatting and frisbee pairs there are around town (fewer on a light device). */
const CHATS = 29;
const FRISBEES = 9;
/** Shown out to this share of the walkers' reach around the view. */
const SHOWN_REACH = 0.8;
/** A group grows into view over this long (seconds), rather than popping in. */
const GROW_IN = 0.7;
/** Frisbees are out only when the town is at least this busy (by day). */
const FRISBEE_HOURS = 0.5;
/** How far you hear a group chatting from your car (metres). */
export const OVERHEARD_WITHIN = 20;
/** The people turn this fast towards whoever's talking (share of the way each second). */
const TURN_RATE = 5;
/** They notice the car you drive within this far (metres), as the people out walking do. */
const NOTICE_CARS_WITHIN = 14;
/** Stamping their feet at you, this many stamps a second. */
const STAMPS_PER_SECOND = 2.4;
/** The frisbees' colours. */
const DISC_COLOURS = ['#e8a33a', '#981e32', '#5aa9a0', '#7bc043', '#f4f1e8'];
/** The lines each conversation has, for `gatherings.ts`. */
const TALK_LINES = GROUP_TALK.map((talk) => talk.length);

/**
 * The share of groups out at a spot this busy (0 to 1) when this much of the town is out (`active`,
 * 0.1 at night to 1): all of them by day where it's busy, a few at night.
 */
export function outShare(active: number, busy: number): number {
  const day = Math.min(1, Math.max(0.15, (active - 0.1) / 0.5));
  return day * (0.6 + 0.4 * busy);
}

/** Where friends get together around town: fewer on a light device. */
export function gatheringsAbout(map: MapData, busyness: Busyness, light: boolean): Gathering[] {
  return findGatherings(map.areas, new Neighbours(map.roads, map.buildings), (x, z) => busyness.at(x, z), light ? Math.round(CHATS / 2) : CHATS, light ? Math.round(FRISBEES / 2) : FRISBEES, seededRandom(31));
}

/** What a pair throws, in place of a frisbee: its shape (flying along +z), what they call out, and which of the townspeople they are. */
export interface ThrownThing { shape: THREE.BufferGeometry; calls: readonly string[]; emoji: string; looks: readonly number[] }

/** Someone in a group: which gathering, where they stand in it, how they're drawn, and how they're moving now. */
interface Friend {
  gathering: number;
  /** their own spot (metres from the gathering's middle) and the way they face there */
  place: Place;
  look: number;
  slot: number;
  facing: number;
  steps: number;
  dodge?: Dodge;
  dox: number;
  doz: number;
}

/** What's going on in a gathering now. */
interface Doing {
  /** the gathering's own clock, so no two groups move together */
  clock: number;
  /** how far it has grown into view (0 hidden, 1 shown) and whether it's wanted out now */
  shown: number;
  keen: number;
  talk?: Talk;
  throw?: Throw;
  /** the frisbee throwers' spots (x, z), and how far apart they are */
  ends?: [{ x: number; z: number }, { x: number; z: number }];
  apart: number;
  /** what was last called out across the frisbee, and how many calls there have been */
  call: string;
  calls: number;
  /** its friends (their numbers) */
  friends: number[];
}

/** A line someone in a group is saying: who (their number in `spots`), the line and its emoji, and a number that's new for each new line. */
export interface Overheard { who: number; line: string; emoji: string; id: number }

/**
 * People out together (see `gatherings.ts`): little circles of friends standing on the lawns
 * chatting, turning to whoever's talking, talking with their hands and laughing together; and pairs
 * throwing a frisbee across the grass, reaching up to catch it and fetching it when it goes wide.
 * They jump clear of the car you drive, as the people out walking do (see `drive/dodge.ts`).
 */
export class GroupLife {
  readonly group = new THREE.Group();
  /** where each of them is: x, y, z, heading and size (0 when hidden), five numbers each */
  readonly spots: Float32Array;
  /** The car you're driving, while you drive, for them to get out of the way of. */
  carToDodge: PlayerCar | null = null;
  private readonly doing: Doing[];
  private readonly friends: Friend[] = [];
  /** Where each look's friends are and how they move; drawn by `detail`, close up or simply. */
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly detail: NearAndFar;
  private readonly discs: THREE.InstancedMesh;
  private readonly material = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  private readonly rand = seededRandom(4242);
  private readonly strideLength: number[];
  private startles: Startle[] = [];
  private readonly pose: Pose = { ox: 0, oz: 0, up: 0, tip: 0, flip: 0, face: null, stamp: 0 };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly lean = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly disc = { x: 0, y: 0, z: 0, flying: false };

  constructor(private readonly gatherings: readonly Gathering[], private readonly terrain: Pick<Terrain, 'heightAt'>, clothes: readonly string[], private readonly lift: number, private readonly thrown?: ThrownThing) {
    const shapes = buildPeople();
    this.strideLength = shapes.map((shape) => STRIDE * ((shape.userData.height as number | undefined) ?? 1));
    const counts = shapes.map(() => 0);
    this.doing = this.gatherings.map((g, k) => {
      const places = g.kind === 'chat' ? circleOf(g.count, this.rand) : this.throwers(g);
      const friends = places.map((place) => {
        const look = thrown ? thrown.looks[Math.floor(this.rand() * thrown.looks.length)] : Math.floor(this.rand() * shapes.length);
        this.friends.push({ gathering: k, place, look, slot: counts[look]++, facing: place.face, steps: this.rand() * Math.PI * 2, dox: 0, doz: 0 });
        return this.friends.length - 1;
      });
      const doing: Doing = { clock: this.rand() * 100, shown: 0, keen: this.rand(), apart: 0, call: '', calls: 0, friends };
      if (g.kind === 'chat') doing.talk = startTalk(g.count, TALK_LINES, this.rand, doing.clock);
      else {
        const a = places[0], b = places[1];
        doing.ends = [{ x: g.x + a.ox, z: g.z + a.oz }, { x: g.x + b.ox, z: g.z + b.oz }];
        doing.apart = Math.hypot(a.ox - b.ox, a.oz - b.oz) || 8;
        doing.throw = newThrow(this.rand() < 0.5 ? 0 : 1, this.rand);
        doing.throw.age = this.rand() * flightTime(doing.apart);
      }
      return doing;
    });
    this.spots = new Float32Array(this.friends.length * 5);

    paintByInstance(this.material);
    peopleFinish(this.material);
    walkCycle(this.material);
    gestureArms(this.material);
    shapes.forEach((shape, k) => {
      if (!counts[k]) { shape.dispose(); return; }
      shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(counts[k] * 2), 2));
      shape.setAttribute('gesture', new THREE.InstancedBufferAttribute(new Float32Array(counts[k] * 2), 2));
      const mesh = new THREE.InstancedMesh(shape, this.material, counts[k]);
      this.meshes[k] = mesh;
    });
    const colour = new THREE.Color();
    for (const f of this.friends) this.meshes[f.look].setColorAt(f.slot, colour.set(clothes[Math.floor(this.rand() * clothes.length)]));
    this.detail = new NearAndFar(this.meshes, buildPeople('near'), buildPeople('far'));
    this.group.add(this.detail.group);

    // The frisbees: a flat disc with a rim, each its own colour.
    // A little bigger than a real one (0.27 m across), like the storybook people's big hands, so it reads from the map.
    const discShape = thrown?.shape ?? new THREE.CylinderGeometry(0.2, 0.17, 0.05, 14);
    const discMaterial = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: !!thrown });
    paintedFinish(discMaterial);
    const frisbees = this.gatherings.filter((g) => g.kind === 'frisbee').length;
    this.discs = new THREE.InstancedMesh(discShape, discMaterial, Math.max(1, frisbees));
    this.discs.frustumCulled = false;
    this.discs.raycast = () => {};
    for (let i = 0; i < frisbees; i++) this.discs.setColorAt(i, colour.set(thrown ? '#ffffff' : DISC_COLOURS[i % DISC_COLOURS.length]));
    this.group.add(this.discs);
    this.group.name = 'ambient-groups';
  }

  /** The two frisbee throwers' spots, facing each other across the gathering's middle. */
  private throwers(g: Gathering): Place[] {
    const half = (THROW_APART[0] + this.rand() * (THROW_APART[1] - THROW_APART[0])) / 2;
    const ux = Math.sin(g.across), uz = Math.cos(g.across);
    return [
      { ox: -ux * half, oz: -uz * half, face: g.across },
      { ox: ux * half, oz: uz * half, face: g.across + Math.PI },
    ];
  }

  /** Dresses them for the weather (see `outdoors` in `peopleKit.ts`). */
  changeClothes(): void { this.detail.changeClothes(); }

  /** How many gatherings there are of each kind (for checking). */
  get counts(): { chats: number; frisbees: number; people: number } {
    return {
      chats: this.gatherings.filter((g) => g.kind === 'chat').length,
      frisbees: this.gatherings.filter((g) => g.kind === 'frisbee').length,
      people: this.friends.length,
    };
  }

  /**
   * Moves everyone on by `dt` seconds. `active` is how much of the town is out (0.1 to 1: fewer
   * groups at night, and no frisbees); groups within `reach` of (x, z) are shown.
   */
  update(dt: number, active: number, x: number, z: number, reach: number): void {
    const near = reach * SHOWN_REACH;
    let disc = 0;
    this.gatherings.forEach((g, k) => {
      const d = this.doing[k];
      const wanted = Math.abs(g.x - x) < near && Math.abs(g.z - z) < near && d.keen < outShare(active, g.busy)
        && (g.kind === 'chat' || active >= FRISBEE_HOURS);
      d.shown = Math.max(0, Math.min(1, d.shown + (wanted ? dt : -dt) / GROW_IN));
      if (d.shown > 0) d.clock += dt;
      if (g.kind === 'chat') this.chat(g, d, dt);
      else this.frisbee(g, d, dt, disc++);
    });
    this.detail.update();
    this.discs.instanceMatrix.needsUpdate = true;
  }

  private chat(g: Gathering, d: Doing, dt: number): void {
    const talk = d.talk;
    if (!talk || d.shown <= 0) { for (const i of d.friends) this.hide(i); return; }
    stepTalk(talk, g.count, TALK_LINES, this.rand, d.clock);
    const laugh = laughing(talk, d.clock);
    const speaker = this.friends[d.friends[talk.speaker]];
    const sx = g.x + speaker.place.ox, sz = g.z + speaker.place.oz;
    d.friends.forEach((i, k) => {
      const f = this.friends[i];
      const fx = g.x + f.place.ox, fz = g.z + f.place.oz;
      const talking = k === talk.speaker;
      const face = talking ? f.place.face : listenFace(fx, fz, f.place.face, sx, sz);
      const hands = talking ? talkingHands(d.clock, k) : { left: 0, right: 0.08 * Math.sin(d.clock * 0.7 + k) + 0.08 };
      // Laughing: a bounce, leaning back, hands up a little.
      const bounce = 0.05 * laugh * Math.abs(Math.sin(d.clock * 16 + k));
      const sway = 0.015 * Math.sin(d.clock * 0.9 + k * 1.7);
      this.place(i, fx + Math.cos(face) * sway, fz - Math.sin(face) * sway, face, {
        up: bounce, lean: -0.16 * laugh + (talking ? 0.05 : 0), left: hands.left + 0.3 * laugh, right: hands.right + 0.4 * laugh, walking: 0, dt, shown: d.shown,
      });
    });
  }

  private frisbee(g: Gathering, d: Doing, dt: number, n: number): void {
    const thr = d.throw, ends = d.ends;
    if (!thr || !ends || d.shown <= 0) {
      for (const i of d.friends) this.hide(i);
      this.discs.setMatrixAt(n, this.m.makeScale(0, 0, 0));
      return;
    }
    const before = thr.age;
    thr.age += dt;
    const fly = flightTime(d.apart);
    // Calls across the grass: as it's caught, or when it goes wide.
    if (before < fly && thr.age >= fly) this.callOut(d, thr.missed ? 'My bad 😭' : this.anyCall());
    if (thr.age >= throwTime(thr, d.apart)) {
      d.throw = newThrow(thr.from === 0 ? 1 : 0, this.rand);
      if (this.rand() < 0.3) this.callOut(d, 'Send it!');
      this.frisbee(g, d, 0, n);
      return;
    }
    const a = ends[thr.from], b = ends[thr.from === 0 ? 1 : 0];
    d.friends.forEach((i, k) => {
      const thrower = k === thr.from;
      const base = ends[k];
      const toOther = Math.atan2(ends[1 - k].x - base.x, ends[1 - k].z - base.z);
      let x = base.x, z = base.z, face = toOther, walking = 0, bend = 0;
      if (!thrower) {
        const c = catcherAt(thr, a, b);
        x += c.ox;
        z += c.oz;
        walking = c.walking;
        bend = c.bend;
        // Walking over to fetch it (and back), they face the way they walk.
        if (c.heading !== null) face = c.heading;
      }
      const arm = throwingArm(thr, d.apart, thrower);
      this.place(i, x, z, face, { up: 0, lean: bend, left: 0.1, right: arm, walking, dt, shown: d.shown, speed: walking ? FETCH_SPEED : 0 });
    });
    // The frisbee: flying, lying on the grass where it landed, or in someone's hand.
    discAt(thr, a, b, this.disc);
    const catcher = this.friends[d.friends[thr.from === 0 ? 1 : 0]];
    const thrower = this.friends[d.friends[thr.from]];
    let spin = d.clock * 18, tilt = 0.12;
    if (!this.disc.flying) {
      const pickedUp = !thr.missed || thr.age > fly + this.fetchWalk(thr) + PICK_UP / 2;
      if (pickedUp) this.inHand(catcher, d.friends[thr.from === 0 ? 1 : 0]);
      else tilt = 0;
      spin = 0;
    } else if (thr.age < 0.05) {
      this.inHand(thrower, d.friends[thr.from]);
    }
    const ground = this.terrain.heightAt(this.disc.x, this.disc.z);
    this.p.set(this.disc.x, ground + this.disc.y, this.disc.z);
    if (this.thrown) {
      // A football points the way it's thrown, turning about its length, nose up and then down.
      const way = Math.atan2(b.x - a.x, b.z - a.z), k = Math.min(1, thr.age / fly);
      this.q.setFromAxisAngle(this.axis.set(0, 0, 1), spin).premultiply(this.lean.setFromAxisAngle(this.axis.set(1, 0, 0), this.disc.flying ? 0.7 * (k - 0.5) : 0)).premultiply(this.lean.setFromAxisAngle(this.up, way));
    } else this.q.setFromAxisAngle(this.up, spin).premultiply(this.lean.setFromAxisAngle(this.axis.set(1, 0, 0), tilt));
    this.s.setScalar(d.shown);
    this.discs.setMatrixAt(n, this.m.compose(this.p, this.q, this.s));
  }

  /** How long a wide throw's catcher walks to reach it (seconds). */
  private fetchWalk(thr: Throw): number {
    return Math.hypot(2.4, thr.wide) / FETCH_SPEED;
  }

  /** Puts the frisbee in friend `i`'s right hand, held out in front. */
  private inHand(f: Friend, i: number): void {
    const o = i * 5;
    this.disc.x = this.spots[o] + Math.sin(f.facing) * 0.35 - Math.cos(f.facing) * 0.25;
    this.disc.z = this.spots[o + 2] + Math.cos(f.facing) * 0.35 + Math.sin(f.facing) * 0.25;
    this.disc.y = 0.95;
  }

  private anyCall(): string {
    const calls = this.thrown?.calls ?? FRISBEE_CALLS;
    return calls[Math.floor(this.rand() * calls.length)];
  }

  private callOut(d: Doing, line: string): void {
    d.call = line;
    d.calls++;
  }

  /**
   * Sets friend `i` at (x, z) facing `face` (turning there smoothly), `up` off the ground, leaning
   * forward by `lean` (radians, back if less than 0), arms raised `left` and `right`, walking by
   * `walking` (0 to 1) at `speed` m/s; or, if the car you drive is coming at them, jumping clear of it.
   */
  private place(i: number, x: number, z: number, face: number, how: { up: number; lean: number; left: number; right: number; walking: number; dt: number; shown: number; speed?: number }): void {
    const f = this.friends[i], o = i * 5, dt = how.dt;
    this.watchForCar(f, i, x, z, dt);
    let up = how.up, lean = how.lean, left = how.left, right = how.right, walking = how.walking, tip = 0, stamp = 0;
    if (f.dodge) {
      const pose = dodgePose(f.dodge, this.pose);
      x += pose.ox;
      z += pose.oz;
      up = pose.up;
      tip = pose.tip + pose.flip;
      stamp = pose.stamp;
      lean = 0;
      left = right = 0;
      walking = pose.face === null ? Math.min(1, Math.hypot(pose.ox - f.dox, pose.oz - f.doz) / Math.max(dt, 1e-3)) : 0;
      if (pose.face !== null) face = pose.face;
      f.dox = pose.ox;
      f.doz = pose.oz;
    }
    f.facing += angleTo(f.facing, face) * Math.min(1, dt * (f.dodge ? 14 : TURN_RATE));
    const mesh = this.meshes[f.look];
    // Legs: walking, stamping at you, or standing still.
    const stride = mesh.geometry.getAttribute('stride') as THREE.InstancedBufferAttribute;
    if (stamp > 0) {
      f.steps = (f.steps + dt * STAMPS_PER_SECOND * Math.PI * 2) % (Math.PI * 2);
      stride.setXY(f.slot, f.steps, 0.45 * stamp);
    } else if (walking > 0) {
      f.steps = (f.steps + dt * ((how.speed ?? 1.2) / this.strideLength[f.look]) * Math.PI * 2) % (Math.PI * 2);
      stride.setXY(f.slot, f.steps, walking);
    } else {
      stride.setXY(f.slot, f.steps, 0);
    }
    (mesh.geometry.getAttribute('gesture') as THREE.InstancedBufferAttribute).setXY(f.slot, left, right);
    const ground = this.terrain.heightAt(x, z);
    this.p.set(x, ground + this.lift + up, z);
    this.q.setFromAxisAngle(this.up, f.facing);
    // Leaning forward (or back) about their feet, across the way they face.
    if (lean) this.q.premultiply(this.lean.setFromAxisAngle(this.axis.set(Math.cos(f.facing), 0, -Math.sin(f.facing)), lean));
    // Bumped over, they tip back away from the car.
    if (tip > 0 && f.dodge) this.q.premultiply(this.lean.setFromAxisAngle(this.axis.set(f.dodge.dz, 0, -f.dodge.dx), tip));
    this.s.setScalar(how.shown);
    this.spots.set([this.p.x, this.p.y, this.p.z, f.facing, how.shown], o);
    mesh.setMatrixAt(f.slot, this.m.compose(this.p, this.q, this.s));
  }

  private hide(i: number): void {
    const f = this.friends[i];
    this.spots[i * 5 + 4] = 0;
    f.dodge = undefined;
    f.dox = f.doz = 0;
    this.meshes[f.look].setMatrixAt(f.slot, this.m.makeScale(0, 0, 0));
  }

  private watchForCar(f: Friend, i: number, x: number, z: number, dt: number): void {
    if (f.dodge) {
      f.dodge.age += dt;
      if (dodged(f.dodge)) {
        f.dodge = undefined;
        f.dox = f.doz = 0;
      }
    }
    const player = this.carToDodge;
    if (!player || (f.dodge && !canBeBumped(f.dodge))) return;
    const px = x + f.dox, pz = z + f.doz;
    if (Math.abs(px - player.x) > NOTICE_CARS_WITHIN || Math.abs(pz - player.z) > NOTICE_CARS_WITHIN) return;
    const dodge = sizeUp(px, pz, player, this.rand());
    if (!dodge || (f.dodge && dodge.kind !== 'bump')) return;
    dodge.bx = f.dox;
    dodge.bz = f.doz;
    f.dodge = dodge;
    this.startles.push({ who: i, kind: dodge.kind, x: px, y: this.spots[i * 5 + 1], z: pz });
  }

  /** Everyone in a group who jumped clear of the car you drive or was bumped by it since last asked (their numbers in `spots`). */
  takeStartles(): Startle[] {
    const out = this.startles;
    this.startles = [];
    return out;
  }

  /**
   * What you'd overhear from your car at (x, z): the line being said in the nearest group within
   * `OVERHEARD_WITHIN` metres, or the last call across a frisbee; null if nobody's near or talking.
   */
  overheard(x: number, z: number): Overheard | null {
    let best: Overheard | null = null, away = OVERHEARD_WITHIN;
    this.gatherings.forEach((g, k) => {
      const d = this.doing[k];
      if (d.shown < 1) return;
      const far = Math.hypot(g.x - x, g.z - z);
      if (far >= away) return;
      if (d.talk) {
        const talk = d.talk;
        if (d.friends.some((i) => this.friends[i].dodge)) return;
        away = far;
        best = { who: d.friends[talk.speaker], line: GROUP_TALK[talk.script][talk.line], emoji: laughing(talk, d.clock) > 0 ? '😂' : '💬', id: k * 100000 + talk.said };
      } else if (d.call && d.throw) {
        away = far;
        best = { who: d.friends[d.throw.from], line: d.call, emoji: this.thrown?.emoji ?? '🥏', id: k * 100000 + d.calls };
      }
    });
    return best;
  }
}
