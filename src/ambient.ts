import * as THREE from 'three';
import { forSchoolBus, type SeenBus } from './schoolRoutes';
import { BUS } from './schoolRun';
import { BridgeDecks, type Span } from './bridges';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData } from './data';
import { HEADLAMP, LAMP_GLOW_PARS, TAIL_LAMP } from './lampGlow';
import { seededRandom } from './random';
import { tiltOnGround } from './groundTilt';
import { Busyness, crowdShare, drawsOf, pickWeighted } from './busyness';
import { DRIFT_NEAR, driftLasts, driftOffset, driftTurn, newDrift, startsDrift, type Drift } from './drive/wander';
import { blinkSignals, carFinish, lightBrakes, paintByInstance, rollWheels } from './trafficCars';
import { NearAndFarCars } from './carDetail';
import { blinker, pullingAway, roundCorner, SIGNAL_FROM, slowingFor, turnAngle, turnReach, turnSpeed, type OnTurn } from './corners';
import { buildPeople, peopleFinish, STRIDE, walkCycle } from './peopleKit';
import { NearAndFar } from './peopleDetail';
import { roundIslands } from './circleIslands';
import { BULB_RADIUS } from './turningCircles';
import { ALONGSIDE, BACK_IN_AHEAD, GIVE_UP_WITHIN, HURRIED_SHARE, HURRIED_SPEED, meetHeadOn, passOffset, passSpeed, ROOM_AHEAD, STILL_MOVING, sidewaysTurn, startPass, stepPass, wantsToPass, type Pass } from './drive/overtake';
import type { Terrain } from './terrain';
import { driverFrom, freshShove, giveWay, knockOn, press, reactTo, settle, settled, shaken, type Crash, type Driver, type Honk, type PlayerCar, type ReactiveTraffic, type Shove } from './drive/traffic';
import { paintedFinish } from './storybook';
import type { CurbsideCars } from './curbParking';
import { waysDriven, type Ways } from './oneWayTraffic';
import { canBeBumped, dodged, dodgePose, sizeUp, type Dodge, type Pose, type Startle } from './drive/dodge';
import { gatheringsAbout, GroupLife, type Overheard } from './groupLife';

/** A network of lines to wander along, joined where they share a point. */
class Network {
  readonly xz: number[] = [];
  readonly next: number[][] = [];
  /** how much each way on from a point is preferred (parallel to `next`): more for main roads */
  readonly preferred: number[][] = [];
  /** how many stretches meet at each point, whichever way they're driven: three or more make a junction */
  readonly meet: number[] = [];
  /** how busy the town is at each point, 0 to 1 (see `busyness.ts`) */
  busy = new Float32Array(0);
  /** points from here on are on the loops round the islands: driven through, but nobody appears on one */
  readonly loopsFrom: number;

  /** `lines`, each preferred `preference[i]` times as much as a line with 1 (all 1 if not given) and driven `ways[i]` (both ways if not given). `loops` are driven one way only, each from a point of a line round and back to it. */
  constructor(lines: readonly number[][], preference?: number[], loops: readonly number[][] = [], ways?: readonly Ways[]) {
    const index = new Map<string, number>();
    const node = (x: number, z: number) => {
      const key = `${x},${z}`;
      let i = index.get(key);
      if (i === undefined) {
        i = this.xz.length / 2;
        index.set(key, i);
        this.xz.push(x, z);
        this.next.push([]);
        this.preferred.push([]);
        this.meet.push(0);
      }
      return i;
    };
    lines.forEach((p, line) => {
      const liked = preference?.[line] ?? 1;
      let prev = -1;
      for (let i = 0; i < p.length; i += 2) {
        const n = node(p[i], p[i + 1]);
        if (prev >= 0 && prev !== n) {
          const way = ways?.[line] ?? 0;
          if (way !== -1) { this.next[prev].push(n); this.preferred[prev].push(liked); }
          if (way !== 1) { this.next[n].push(prev); this.preferred[n].push(liked); }
          this.meet[prev]++;
          this.meet[n]++;
        }
        prev = n;
      }
    });
    this.loopsFrom = this.next.length;
    for (const p of loops) {
      const home = node(p[0], p[1]);
      let prev = home;
      for (let i = 2; i < p.length; i += 2) {
        // Points of its own, so nobody turns off it onto the way in.
        const n = i + 2 < p.length ? this.next.length : home;
        if (n !== home) {
          this.xz.push(p[i], p[i + 1]);
          this.next.push([]);
          this.preferred.push([]);
          this.meet.push(0);
        }
        this.next[prev].push(n);
        this.meet[prev]++;
        this.preferred[prev].push(1);
        prev = n;
      }
    }
  }

  /** Whether two points are at the same spot (a loop's way in and way out are). */
  together(a: number, b: number): boolean {
    return this.xz[a * 2] === this.xz[b * 2] && this.xz[a * 2 + 1] === this.xz[b * 2 + 1];
  }

  /** Notes how busy the town is at each point. */
  measure(busyness: Busyness): void {
    this.busy = new Float32Array(this.next.length);
    for (let i = 0; i < this.next.length; i++) this.busy[i] = busyness.at(this.xz[i * 2], this.xz[i * 2 + 1]);
  }
}

interface Walker {
  from: number; to: number; along: number; length: number; speed: number; heading: number; age: number;
  /** the point it came through before `from` (-1 if it only just arrived), and the one it goes on to after `to` */
  prev: number;
  then: number;
  /** the turn at `to` onto the next stretch, and at `from` off the last one (radians, positive right; see `turnAngle`) */
  turnAhead: number;
  turnBehind: number;
  /** how far either side of `to`, and of `from`, those turns are spread (metres; see `turnReach`) */
  reachAhead: number;
  reachBehind: number;
  /** share of its usual speed the turns ahead and behind let it go at (the cars slow down for corners) */
  cornerPace: number;
  /** share of its usual speed it's driving at (it slows and stops for the car you drive) */
  pace: number;
  /** how its driver handles the pedals (see `press`) */
  driver: Driver;
  /** how long the car you drive has been in its way (seconds) */
  noticing: number;
  /** whether it's braking, or sitting waiting, so its brake lights are on */
  braking: boolean;
  /** how far it has pulled over towards the kerb (metres) */
  aside: number;
  /** in a hurry: drives quicker, and passes slower cars on a clear straight (see `overtake.ts`) */
  hurried?: boolean;
  pass?: Pass;
  /** how far across the road passing had taken it last frame (metres towards the kerb), and how much it's turned to follow (radians) */
  across: number;
  acrossTurn: number;
  /** how far over it has moved to get past cars parked at the curb (metres, negative: away from them), and how much it's turned to do it (radians) */
  round: number;
  roundTurn: number;
  /** how fast passing lets it go (m/s): slower while dropping back behind a car to pull in */
  passLimit: number;
  /** wandering in its lane, now and then, near the car you drive (see `wander.ts`) */
  drift?: Drift;
  /** how far its wandering had taken it last frame (metres towards the kerb), and how much it's turned to follow it (radians) */
  drifted: number;
  driftTurn: number;
  /** knocked by the car you drive: sliding, spinning, then easing back into its lane */
  shove?: Shove;
  /** whether it has honked about the latest knock yet */
  honkedAboutShove?: boolean;
  /** when it may next honk (seconds on the traffic's own clock) */
  honkAfter: number;
  /** a little higher or lower horn than the next car */
  pitch: number;
  /** not looking, for this stretch of street: drives on regardless of other traffic, and may bump into it */
  dozy: boolean;
  /** gone for now (somewhere else in town): not shown, until it's needed around the view again */
  away: boolean;
  /** jumping clear of the car you drive, or bumped by it (the people; see `dodge.ts`) */
  dodge?: Dodge;
  /** the way they face (radians), turning smoothly as they dodge */
  facing: number;
  /** how far from their path the dodge had them last frame (metres, x and z) */
  dox: number;
  doz: number;
}


/** Only cars this close to the car you drive react to it (metres)... */
const REACT_WITHIN = 40;
/** ...and the cars behind wait for cars stopped this close to it (when cars don't give way to each other). */
const QUEUE_WITHIN = 70;
/** Cars lean with the land this far ahead and behind their middle, and to each side (metres). */
const CAR_HALF_LENGTH = 1.8;
const CAR_HALF_WIDTH = 0.8;
/** Even the quietest street or path is this much as likely to be picked as a busy one... */
const QUIET_FLOOR = 0.12;
/** ...and new arrivals try this many spots, keeping the first that passes a roll against how busy it is. */
const ARRIVAL_TRIES = 12;
/** Around the view, the area counted for how busy it is is refreshed when the view moves this share of its size. */
const RECOUNT_AFTER = 0.2;
/**
 * How many cars and walkers are out around town (fewer on a light device). Kept a little
 * below a real busy day, so the streets feel lively without crowding the view.
 */
const CARS = 120;
const CARS_LIGHT = 54;
const WALKERS = 127;
const WALKERS_LIGHT = 54;
/** Over the number wanted, one beyond this share of the way to the edge leaves at its next corner, if the corner is quiet. */
const LEAVE_BEYOND = 0.5;
/** Cars keep this far to the right of their street's middle (metres). */
const CAR_RIGHT = 2.2;
/** Half a car's width (metres), and how far it moves over for a parked one for each metre it goes. */
const CAR_HALF = 0.9, MOVE_OVER_RATE = 0.28;
/** On each stretch of street, a car has this chance of not looking (and may bump into another car). */
const DOZY_CHANCE = 0.1;
/** A car only arrives with this much room round it (metres), so it doesn't appear inside another. */
const ROOM_TO_ARRIVE = 8;
/** Bumps between cars are gentler than the physics alone would make them. */
const BUMP_SOFTER = 0.6;
/** A car honks at most this often (seconds)... */
const HONK_EVERY = 5;
/** ...and the traffic as a whole no more often than this, so it toots rather than blares. */
const ANY_HONK_EVERY = 0.6;

/**
 * Things that wander the map on their own, just for life: cars on the
 * streets and people on the paths. They're not clickable and aren't real data.
 */
class Wanderers {
  /** Holds one instanced mesh per shape they're drawn with. */
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  /** The people's near and far shapes (see `peopleDetail.ts`); the cars are drawn straight from `meshes`. */
  private detail: NearAndFar | null = null;
  private readonly material = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
  /** each one's colour, which shape it's drawn with, and its place in that shape's mesh */
  private readonly colours: THREE.Color[] = [];
  private readonly look: Uint8Array;
  private readonly slot: Uint32Array;
  private readonly walkers: Walker[] = [];
  private readonly rand = seededRandom(99);
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  /** Whether their wheels turn as they go (the cars'; see `rollWheels`), how far each one's have turned, and each shape's wheel size. */
  private wheels = false;
  private roll: Float32Array;
  private wheelRadius: number[] = [];
  /** Whether their tail lamps light up as they brake (the cars'; see `lightBrakes`). */
  private brakeLamps = false;
  /**
   * Whether they walk, legs and arms swinging (the people's; see `walkCycle`), how far through
   * a stride each one is (radians), and how far each shape goes in one stride (metres).
   */
  private walking = false;
  private readonly steps: Float32Array;
  private strideLength: number[] = [];
  /** how many are out right now (fewer at night) */
  active = 1;
  /** Whether they give way to each other (the cars do; people just walk). */
  giveWay = false;
  /** The bridges they cross, so they go over on the deck (set once the bridges are built). */
  decks: BridgeDecks | null = null;
  /** The cars parked along the curbs, for the traffic to go round (once they're parked). */
  curbside: CurbsideCars | null = null;
  /** Whether they lean with the slope of the land (the cars do; people stand up straight). */
  tilt = false;
  /** Whether they slow down for sharp corners (the cars do; people just walk round them). */
  slowForCorners = false;
  /** Whether they blink a turn signal at junctions (the cars; see `blinkSignals`). */
  private signals = false;
  /** The cars' near and far shapes (see `carDetail.ts`), once they have them. */
  private nearAndFar: NearAndFarCars | null = null;
  /** Where someone is on a corner, worked out afresh for each one. */
  private readonly turn: OnTurn = { x: 0, z: 0, heading: 0 };
  /** Whether they get out of the way of the car you drive (the people do; see `dodge.ts`). */
  dodgeCars = false;
  /** The car you're driving, while you drive, for the people to get out of the way of (they don't react to it as the traffic does). */
  carToDodge: PlayerCar | null = null;
  private startles: Startle[] = [];
  private readonly pose: Pose = { ox: 0, oz: 0, up: 0, tip: 0, flip: 0, face: null, stamp: 0 };
  private readonly tipAxis = new THREE.Vector3();
  private readonly tipQ = new THREE.Quaternion();
  /** where each one is: x, y, z, heading and size (0 when hidden), five numbers each */
  readonly spots: Float32Array;
  /** whether each one is braking (1) or not (0), for its brake lights */
  readonly brakes: Float32Array;
  /** The car you're driving, while you drive: these react to it. */
  player: PlayerCar | null = null;
  private honks: Honk[] = [];
  /** Cars stopped or knocked near the car you drive: the cars behind them wait. */
  private readonly blockers: number[] = [];
  /** The school buses on their rounds, which cars stay behind, and stop for. */
  schoolBuses: readonly SeenBus[] = [];
  private clock = 0;
  private nextHonk = 0;
  /** How many times cars have bumped into each other, for checking. */
  bumps = 0;
  /** The points near the view, and how busy they are on average (refreshed as the view moves). */
  private nearby: number[] = [];
  private nearbyBusy = 0;
  private readonly nearbyFrom = { x: Infinity, z: Infinity, radius: 0 };
  /** How many are shown around the view now, and how many are wanted there. */
  private here = 0;
  private wanted = 0;

  constructor(
    private readonly net: Network,
    shapes: THREE.BufferGeometry[],
    colours: string[],
    count: number,
    speed: [number, number],
    /** how far to the right of the line to stay, like driving on the right */
    private readonly keepRight: number,
    private readonly lift: number,
    private readonly terrain: Terrain,
    finish: (material: THREE.MeshLambertMaterial) => void = paintedFinish,
  ) {
    paintByInstance(this.material);
    finish(this.material);
    this.spots = new Float32Array(count * 5);
    this.brakes = new Float32Array(count);
    this.look = new Uint8Array(count);
    this.slot = new Uint32Array(count);
    this.roll = new Float32Array(count);
    // Each starts at a different point in their stride (spread by the golden angle), so no two step together.
    this.steps = new Float32Array(count).map((_, i) => (i * 2.39996) % (Math.PI * 2));
    // Start everyone on a random line, spread out along it.
    const linked = net.next.map((n, i) => (n.length && i < net.loopsFrom ? i : -1)).filter((i) => i >= 0);
    for (let i = 0; i < count; i++) {
      const from = linked[Math.floor(this.rand() * linked.length)];
      const to = net.next[from][Math.floor(this.rand() * net.next[from].length)];
      const w: Walker = {
        from, to, along: 0, length: 0, speed: speed[0] + this.rand() * (speed[1] - speed[0]), heading: 0, age: 1,
        prev: -1, then: from, turnAhead: 0, turnBehind: 0, reachAhead: 0, reachBehind: 0, cornerPace: 1,
        pace: 1, aside: 0, drifted: 0, driftTurn: 0, across: 0, acrossTurn: 0, round: 0, roundTurn: 0, passLimit: Infinity, honkAfter: 0, pitch: 0.85 + this.rand() * 0.3, dozy: false, away: true,
        driver: driverFrom(this.rand()), noticing: 0, braking: false, facing: 0, dox: 0, doz: 0,
      };
      this.startEdge(w, from, to);
      w.along = this.rand() * w.length;
      w.heading = this.edgeHeading(w);
      this.walkers.push(w);
      this.colours.push(new THREE.Color(colours[Math.floor(this.rand() * colours.length)]));
    }
    this.dress(shapes);
  }

  /**
   * Draws them with these shapes, shared out in turn, each keeping its colour. A shape's corners
   * marked `paint` 0 keep their own colour (see `paintByInstance`); without `paint`, all of it
   * takes each one's colour. Shapes no longer used are disposed.
   */
  dress(shapes: THREE.BufferGeometry[]): void {
    for (const old of this.meshes) {
      this.group.remove(old);
      if (!shapes.includes(old.geometry)) old.geometry.dispose();
      old.dispose();
    }
    const counts = shapes.map(() => 0);
    for (let i = 0; i < this.walkers.length; i++) {
      this.look[i] = i % shapes.length;
      this.slot[i] = counts[this.look[i]]++;
    }
    this.wheelRadius = shapes.map((shape) => (shape.userData.wheelRadius as number | undefined) ?? 0);
    this.strideLength = shapes.map((shape) => STRIDE * ((shape.userData.height as number | undefined) ?? 1));
    this.meshes = shapes.map((shape, k) => {
      if (!shape.getAttribute('paint')) {
        shape.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(1), 1));
      }
      if (this.wheels) {
        if (!shape.getAttribute('wheelAxle')) shape.setAttribute('wheelAxle', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count * 4), 4));
        shape.setAttribute('wheelSpin', new THREE.InstancedBufferAttribute(new Float32Array(counts[k]), 1));
      }
      if (this.brakeLamps) {
        if (!shape.getAttribute('tail')) shape.setAttribute('tail', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count), 1));
        shape.setAttribute('braking', new THREE.InstancedBufferAttribute(new Float32Array(counts[k]), 1));
      }
      if (this.signals) {
        if (!shape.getAttribute('signal')) shape.setAttribute('signal', new THREE.BufferAttribute(new Float32Array(shape.getAttribute('position').count), 1));
        shape.setAttribute('indicate', new THREE.InstancedBufferAttribute(new Float32Array(counts[k]), 1));
      }
      if (this.walking) {
        shape.setAttribute('stride', new THREE.InstancedBufferAttribute(new Float32Array(counts[k] * 2), 2));
      }
      const mesh = new THREE.InstancedMesh(shape, this.material, counts[k]);
      mesh.frustumCulled = false;
      mesh.raycast = () => {}; // never picked by taps or clicks
      this.group.add(mesh);
      return mesh;
    });
    this.colours.forEach((colour, i) => this.meshes[this.look[i]].setColorAt(this.slot[i], colour));
  }

  /** Draws the ones far off with these simple shapes, one for each of theirs (for the cars: see `carDetail.ts`). */
  simplerFarOff(far: THREE.BufferGeometry[]): void {
    if (this.nearAndFar) { this.group.remove(this.nearAndFar.group); this.nearAndFar.dispose(); }
    this.nearAndFar = new NearAndFarCars(this.meshes, far);
    this.group.remove(...this.meshes);
    this.group.add(this.nearAndFar.group);
  }

  /** Turns their wheels as they go (for the cars: see `rollWheels`). */
  rollWheels(): void {
    if (this.wheels) return;
    this.wheels = true;
    rollWheels(this.material);
    this.dress(this.meshes.map((mesh) => mesh.geometry));
  }

  /** Lights their tail lamps as they brake (for the cars: see `lightBrakes`). */
  lightBrakes(): void {
    if (this.brakeLamps) return;
    this.brakeLamps = true;
    lightBrakes(this.material);
    this.dress(this.meshes.map((mesh) => mesh.geometry));
  }

  /** Blinks their turn signals at junctions (for the cars: see `blinkSignals`). */
  blinkSignals(): void {
    if (this.signals) return;
    this.signals = true;
    blinkSignals(this.material);
    this.dress(this.meshes.map((mesh) => mesh.geometry));
  }

  /** Swings their legs and arms as they go (for the people: see `walkCycle`), each look drawn with its simpler shapes from `near` and `far` as it's further off. */
  walk(near: THREE.BufferGeometry[], far: THREE.BufferGeometry[]): void {
    if (this.walking) return;
    this.walking = true;
    walkCycle(this.material);
    this.dress(this.meshes.map((mesh) => mesh.geometry));
    this.detail = new NearAndFar(this.meshes, near, far);
    this.group.remove(...this.meshes);
    this.group.add(this.detail.group);
  }

  /** Dresses the people for the weather (see `outdoors` in `peopleKit.ts`). */
  changeClothes(): void { this.detail?.changeClothes(); }

  /** The ground under them: a bridge deck if they're crossing one, otherwise the land. */
  private groundAt(x: number, z: number, was: number): number {
    return this.decks?.at(x, z, was) ?? this.terrain.heightAt(x, z);
  }

  /** Sets `w` off from point `from` towards `to`, having come through `prev` (-1 if it's only just arrived), and picks where it goes after. */
  private startEdge(w: Walker, from: number, to: number, prev = -1): void {
    const xz = this.net.xz;
    w.from = from;
    w.to = to;
    w.along = 0;
    // (Hurried drivers are always looking, for a chance to pass.)
    w.dozy = this.giveWay && this.rand() < DOZY_CHANCE && !w.hurried;
    w.length = Math.hypot(xz[to * 2] - xz[from * 2], xz[to * 2 + 1] - xz[from * 2 + 1]) || 0.01;
    // Knowing which way it goes on, and where it came from, it can round the corners at both ends.
    w.prev = prev;
    w.then = this.wayOn(w);
    const t = w.then;
    w.turnAhead = turnAngle(xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1], xz[t * 2], xz[t * 2 + 1]);
    w.reachAhead = turnReach(xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1], xz[t * 2], xz[t * 2 + 1]);
    w.turnBehind = prev < 0 ? 0 : turnAngle(xz[prev * 2], xz[prev * 2 + 1], xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1]);
    w.reachBehind = prev < 0 ? 0 : turnReach(xz[prev * 2], xz[prev * 2 + 1], xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1]);
  }

  /**
   * Where `w` is on the curve round the corner at either end of its stretch, `right` metres to
   * the right of the line (see `roundCorner`), or null on the straight between them.
   */
  private onTurn(w: Walker, right: number): OnTurn | null {
    const xz = this.net.xz, { prev, from, to, then } = w;
    const ahead = w.length - w.along;
    if (ahead < w.reachAhead && w.reachAhead > 0.05) {
      return roundCorner(xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1], xz[then * 2], xz[then * 2 + 1], right, (w.reachAhead - ahead) / (2 * w.reachAhead), this.turn);
    }
    if (prev >= 0 && w.along < w.reachBehind && w.reachBehind > 0.05) {
      return roundCorner(xz[prev * 2], xz[prev * 2 + 1], xz[from * 2], xz[from * 2 + 1], xz[to * 2], xz[to * 2 + 1], right, 0.5 + w.along / (2 * w.reachBehind), this.turn);
    }
    return null;
  }

  /** The share of its usual speed `w` may go at for the corners at each end of its stretch: it slows down for a sharp turn and pulls away after it. */
  private forCorners(w: Walker): number {
    let allowed = slowingFor(w.length - w.along - w.reachAhead, turnSpeed(w.turnAhead, w.reachAhead));
    if (w.prev >= 0) allowed = Math.min(allowed, pullingAway(w.along - w.reachBehind, turnSpeed(w.turnBehind, w.reachBehind)));
    return Math.min(1, allowed / w.speed);
  }

  /** Which of car `i`'s turn signals is lit now (1 left, -1 right, 0 neither): blinking from a little before a turn at a junction until it's round it. */
  private signalFor(w: Walker, i: number): number {
    if (w.shove) return 0;
    const meet = this.net.meet;
    // (Each car's signal blinks in its own time.)
    const clock = this.clock + i * 0.37;
    if (meet[w.to] >= 3 && w.length - w.along < SIGNAL_FROM) return blinker(w.turnAhead, clock);
    if (w.prev >= 0 && meet[w.from] >= 3 && w.along < w.reachBehind) return blinker(w.turnBehind, clock);
    return 0;
  }

  private edgeHeading(w: Walker): number {
    const xz = this.net.xz;
    return Math.atan2(xz[w.to * 2] - xz[w.from * 2], xz[w.to * 2 + 1] - xz[w.from * 2 + 1]);
  }

  /** How likely a point is to be picked, for how busy it is: from `QUIET_FLOOR` on a quiet street to 1 at the busiest. */
  private liking(n: number): number {
    return QUIET_FLOOR + (1 - QUIET_FLOOR) * this.net.busy[n];
  }

  /** Notes the points near the view and how busy they are, when the view has moved enough. */
  private countNearby(cx: number, cz: number, radius: number): void {
    const from = this.nearbyFrom;
    if (Math.hypot(cx - from.x, cz - from.z) < radius * RECOUNT_AFTER && Math.abs(radius - from.radius) < radius * RECOUNT_AFTER) return;
    from.x = cx; from.z = cz; from.radius = radius;
    const xz = this.net.xz, busy = this.net.busy;
    this.nearby = [];
    let total = 0;
    for (let n = 0; n < this.net.loopsFrom; n++) {
      if (!this.net.next[n].length || Math.abs(xz[n * 2] - cx) > radius || Math.abs(xz[n * 2 + 1] - cz) > radius) continue;
      this.nearby.push(n);
      total += busy[n];
    }
    this.nearbyBusy = this.nearby.length ? total / this.nearby.length : 0;
  }

  /** Brings someone back, to a spot near the view: more likely a busy one. (A car whose spot is taken stays away for now.) */
  private arrive(w: Walker): void {
    const nearby = this.nearby;
    if (!nearby.length) return;
    let n = nearby[Math.floor(this.rand() * nearby.length)];
    for (let tries = 1; tries < ARRIVAL_TRIES && this.rand() > this.liking(n); tries++) n = nearby[Math.floor(this.rand() * nearby.length)];
    this.startEdge(w, n, this.net.next[n][Math.floor(this.rand() * this.net.next[n].length)]);
    w.along = this.rand() * w.length;
    w.heading = this.edgeHeading(w);
    if (this.giveWay && this.spotTaken(w)) return;
    w.age = 0;
    w.pace = 1;
    w.noticing = 0;
    w.braking = false;
    w.aside = 0;
    w.pass = undefined;
    w.across = 0;
    w.acrossTurn = 0;
    w.round = 0;
    w.roundTurn = 0;
    w.drift = undefined;
    w.drifted = 0;
    w.driftTurn = 0;
    w.shove = undefined;
    w.dodge = undefined;
    w.dox = w.doz = 0;
    w.away = false;
  }

  /** Whether another car is already where `w`, on its way along its stretch, would arrive. */
  private spotTaken(w: Walker): boolean {
    const xz = this.net.xz, s = this.spots, t = w.along / w.length;
    const x = xz[w.from * 2] + (xz[w.to * 2] - xz[w.from * 2]) * t - Math.cos(w.heading) * this.keepRight;
    const z = xz[w.from * 2 + 1] + (xz[w.to * 2 + 1] - xz[w.from * 2 + 1]) * t + Math.sin(w.heading) * this.keepRight;
    for (let o = 0; o < s.length; o += 5) if (s[o + 4] > 0 && Math.hypot(s[o] - x, s[o + 2] - z) < ROOM_TO_ARRIVE) return true;
    return this.schoolBuses.some((bus) => Math.hypot(bus.x - x, bus.z - z) < ROOM_TO_ARRIVE + BUS.long / 2);
  }

  /** At a corner, which way on: any way but back (unless it's a dead end), busier ways and main roads more likely. */
  private wayOn(w: Walker): number {
    const ways = this.net.next[w.to], preferred = this.net.preferred[w.to];
    const weights = ways.map((n, k) => (this.net.together(n, w.from) && ways.length > 1 ? 0 : this.liking(n) * preferred[k]));
    return ways[pickWeighted(weights, this.rand())] ?? w.from;
  }

  /** Moves everyone along, keeping them within `radius` metres of (cx, cz), where you're looking. */
  update(dt: number, cx: number, cz: number, radius: number): void {
    const xz = this.net.xz;
    const shown = Math.round(this.walkers.length * this.active);
    this.clock += dt;
    this.findBlockers(shown);
    // How many to show around the view, for how busy it is; arrivals top it up a few at a time.
    this.countNearby(cx, cz, radius * 0.95);
    this.wanted = Math.round(shown * crowdShare(this.nearbyBusy));
    // (Counted as of last frame.)
    let arrivals = Math.ceil(Math.max(0, this.wanted - this.here) * Math.min(1, dt * 2));
    let over = this.here - this.wanted;
    this.here = 0;
    this.walkers.forEach((w, i) => {
      if (w.away && i < shown && arrivals > 0) { this.arrive(w); arrivals--; }
      if (w.away || i >= shown) { this.hide(i); return; }
      w.age += dt;
      // Dodging the car you drive, they stop going along their path until they're back on it.
      if (this.dodgeCars) this.watchForCar(w, i, i < shown, dt);
      const going = w.dodge ? 0 : w.speed * w.pace;
      w.along += going * dt;
      if (this.wheels) this.turnWheels(i, going * dt);
      if (this.walking && !w.dodge) this.takeSteps(i, going, dt);
      while (w.along >= w.length) {
        const left = w.along - w.length;
        // Over the number wanted around the view, one well out from the middle leaves at a quiet corner.
        if (over > 0 && this.rand() > this.liking(w.to)
          && Math.hypot(xz[w.to * 2] - cx, xz[w.to * 2 + 1] - cz) > radius * LEAVE_BEYOND) {
          over--;
          w.away = true;
          this.hide(i);
          return;
        }
        this.startEdge(w, w.to, w.then, w.from);
        w.along = left;
      }
      const t = w.along / w.length;
      const ax = xz[w.from * 2], az = xz[w.from * 2 + 1], bx = xz[w.to * 2], bz = xz[w.to * 2 + 1];
      const dx = (bx - ax) / w.length, dz = (bz - az) / w.length;
      // Right-hand side of the direction of travel (x east, z south), pulled over to the kerb if it's making way.
      const wanted = this.keepRight + w.aside + this.wander(w, i, i < shown, dt) + this.overtake(w, i, i < shown, dt);
      const right = this.curbside ? Math.min(wanted, this.keepRight + this.goRound(w, this.curbside.roomRight(ax + (bx - ax) * t, az + (bz - az) * t, dx, dz, CAR_HALF), dt)) : wanted;
      const laneX = ax + (bx - ax) * t - dz * this.keepRight, laneZ = az + (bz - az) * t + dx * this.keepRight;
      // Wandered out of the area around the view: gone, until it's needed again.
      if (Math.abs(laneX - cx) > radius || Math.abs(laneZ - cz) > radius) {
        w.away = true;
        this.hide(i);
        return;
      }
      this.here++;
      // Along the straight, or round the curve at a corner.
      const bend = this.onTurn(w, right);
      const atX = bend ? bend.x : ax + (bx - ax) * t - dz * right, atZ = bend ? bend.z : az + (bz - az) * t + dx * right;
      const target = bend ? bend.heading : Math.atan2(dx, dz);
      let turn = target - w.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      w.heading += turn * Math.min(1, dt * 6);
      if (this.slowForCorners) w.cornerPace = this.forCorners(w);
      this.react(w, i, i < shown, atX, atZ, dt);
      if (this.brakeLamps) this.showBraking(i, w.braking);
      if (this.signals) this.showSignal(i, this.signalFor(w, i));
      let x = atX + (w.shove?.ox ?? 0);
      let z = atZ + (w.shove?.oz ?? 0);
      let heading = w.heading + (w.shove?.turn ?? 0) + w.driftTurn + w.acrossTurn + w.roundTurn;
      let up = 0, tip = 0;
      if (w.dodge) {
        const pose = dodgePose(w.dodge, this.pose);
        x += pose.ox;
        z += pose.oz;
        up = pose.up;
        tip = pose.tip + pose.flip;
        // They turn to face you (or the way they jump) quickly, but not in a blink.
        const wanted = pose.face ?? heading;
        w.facing += Math.atan2(Math.sin(wanted - w.facing), Math.cos(wanted - w.facing)) * Math.min(1, dt * 14);
        heading = w.facing;
        if (this.walking) this.dodgeSteps(i, pose, Math.hypot(pose.ox - w.dox, pose.oz - w.doz), dt);
        w.dox = pose.ox;
        w.doz = pose.oz;
      } else {
        w.facing = heading;
      }
      // Where they were, to tell crossing a bridge from passing under it.
      const was = this.spots[i * 5 + 1] - this.lift;
      if (this.tilt && i < shown) {
        const ground = tiltOnGround((gx, gz) => this.groundAt(gx, gz, was), x, z, Math.sin(heading), Math.cos(heading), CAR_HALF_LENGTH, CAR_HALF_WIDTH, this.q);
        this.p.set(x, ground + this.lift, z);
      } else {
        this.p.set(x, this.groundAt(x, z, was) + this.lift + up, z);
        this.q.setFromAxisAngle(this.up, heading);
        // Bumped over, they tip back about their feet, away from the car.
        if (tip > 0 && w.dodge) {
          this.tipQ.setFromAxisAngle(this.tipAxis.set(w.dodge.dz, 0, -w.dodge.dx), tip);
          this.q.premultiply(this.tipQ);
        }
      }
      // New arrivals grow in, rather than popping into view.
      this.s.setScalar(Math.min(1, w.age * 1.5));
      this.spots.set([this.p.x, this.p.y, this.p.z, heading, this.s.x], i * 5);
      this.meshes[this.look[i]].setMatrixAt(this.slot[i], this.m.compose(this.p, this.q, this.s));
    });
    this.nearAndFar?.update();
    for (const mesh of this.meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      const spin = mesh.geometry.getAttribute('wheelSpin');
      if (spin) spin.needsUpdate = true;
      const braking = mesh.geometry.getAttribute('braking');
      if (braking) braking.needsUpdate = true;
      const indicate = mesh.geometry.getAttribute('indicate');
      if (indicate) indicate.needsUpdate = true;
      const stride = mesh.geometry.getAttribute('stride');
      if (stride) stride.needsUpdate = true;
    }
    this.detail?.update();
    if (this.player) this.knockOnwards(shown);
  }

  /** Rolls car `i`'s wheels on by `metres` driven. */
  private turnWheels(i: number, metres: number): void {
    const radius = this.wheelRadius[this.look[i]];
    if (!radius) return;
    this.roll[i] = (this.roll[i] + metres / radius) % (Math.PI * 2);
    (this.meshes[this.look[i]].geometry.getAttribute('wheelSpin') as THREE.InstancedBufferAttribute).setX(this.slot[i], this.roll[i]);
  }

  /**
   * Walks person `i` on at `speed` (m/s) for `dt` seconds: their stride moves on as far as they
   * went, so their feet keep to the ground; they stride out fully from a slow walk, and stand
   * still when stopped.
   */
  private takeSteps(i: number, speed: number, dt: number): void {
    this.steps[i] = (this.steps[i] + (speed * dt / this.strideLength[this.look[i]]) * Math.PI * 2) % (Math.PI * 2);
    const stride = this.meshes[this.look[i]].geometry.getAttribute('stride') as THREE.InstancedBufferAttribute;
    stride.setXY(this.slot[i], this.steps[i], Math.min(1, speed / WALK_FULL_STRIDE));
  }

  /**
   * Swings person `i`'s legs and arms while they dodge (see `dodgePose`): legs together in the air
   * and lying down, stamping on the spot, and walking as they go back to their path (`moved`
   * metres this frame).
   */
  private dodgeSteps(i: number, pose: Pose, moved: number, dt: number): void {
    if (pose.stamp > 0) {
      // Quick, short stamps.
      this.steps[i] = (this.steps[i] + dt * STAMPS_PER_SECOND * Math.PI * 2) % (Math.PI * 2);
      const stride = this.meshes[this.look[i]].geometry.getAttribute('stride') as THREE.InstancedBufferAttribute;
      stride.setXY(this.slot[i], this.steps[i], 0.45 * pose.stamp);
    } else if (pose.face === null) {
      this.takeSteps(i, dt > 0 ? moved / dt : 0, dt);
    } else {
      const stride = this.meshes[this.look[i]].geometry.getAttribute('stride') as THREE.InstancedBufferAttribute;
      stride.setXY(this.slot[i], this.steps[i], 0);
    }
  }

  /**
   * Person `i` keeps an eye out for the car you drive: if it's coming at them they jump clear, or
   * get bumped if it's too fast (see `sizeUp`); either way they walk back to their path after.
   */
  private watchForCar(w: Walker, i: number, shown: boolean, dt: number): void {
    if (w.dodge) {
      w.dodge.age += dt;
      if (dodged(w.dodge)) {
        w.dodge = undefined;
        w.dox = w.doz = 0;
      }
    }
    const player = this.carToDodge, o = i * 5;
    if (!player || !shown || this.spots[o + 4] <= 0 || (w.dodge && !canBeBumped(w.dodge))) return;
    const x = this.spots[o], z = this.spots[o + 2];
    if (Math.abs(x - player.x) > NOTICE_CARS_WITHIN || Math.abs(z - player.z) > NOTICE_CARS_WITHIN) return;
    const dodge = sizeUp(x, z, player, this.rand());
    // Already out of the way, they only notice a car if it bumps them.
    if (!dodge || (w.dodge && dodge.kind !== 'bump')) return;
    // (A bump while dodging starts from wherever they've got to.)
    dodge.bx = w.dox;
    dodge.bz = w.doz;
    w.dodge = dodge;
    this.startles.push({ who: i, kind: dodge.kind, x, y: this.spots[o + 1], z });
  }

  /** Who has jumped clear of the car you drive, or been bumped by it, since last asked. */
  takeStartles(): Startle[] {
    const startles = this.startles;
    this.startles = [];
    return startles;
  }

  /** Lights car `i`'s tail lamps, or not. */
  private showBraking(i: number, on: boolean): void {
    this.brakes[i] = on ? 1 : 0;
    (this.meshes[this.look[i]].geometry.getAttribute('braking') as THREE.InstancedBufferAttribute).setX(this.slot[i], this.brakes[i]);
  }

  /** Lights car `i`'s turn signal on its left (1) or right (-1), or neither (0). */
  private showSignal(i: number, side: number): void {
    (this.meshes[this.look[i]].geometry.getAttribute('indicate') as THREE.InstancedBufferAttribute).setX(this.slot[i], side);
  }

  /** Hides number `i` (gone, or not out at this time of day), where it was. */
  private hide(i: number): void {
    this.spots[i * 5 + 4] = 0;
    this.brakes[i] = 0;
    this.meshes[this.look[i]].setMatrixAt(this.slot[i], this.m.makeScale(0, 0, 0));
  }

  /** How many are shown around the view, and how many are wanted there for how busy it is (for checking). */
  get crowd(): { here: number; wanted: number; busy: number } {
    return { here: this.here, wanted: this.wanted, busy: this.nearbyBusy };
  }

  /** Knocked cars sliding into other cars shove those along too, rather than passing through them. */
  private knockOnwards(shown: number): void {
    const s = this.spots;
    for (let i = 0; i < shown; i++) {
      const shove = this.walkers[i].shove;
      if (!shove || Math.hypot(shove.vx, shove.vz) < 0.3) continue;
      const slider = { x: s[i * 5], z: s[i * 5 + 2], heading: s[i * 5 + 3] };
      for (let j = 0; j < shown; j++) {
        if (j === i || Math.abs(s[j * 5] - slider.x) > 5 || Math.abs(s[j * 5 + 2] - slider.z) > 5) continue;
        const knock = knockOn(slider, shove.vx, shove.vz, { x: s[j * 5], z: s[j * 5 + 2], heading: s[j * 5 + 3] });
        if (!knock) continue;
        shove.vx = knock.slider.vx;
        shove.vz = knock.slider.vz;
        this.shove(j, { speed: 0, ...knock.knocked });
      }
    }
  }

  /** Makes this share of them hurried, driving at this speed range instead (the cars: see `overtake.ts`). */
  hurry(share: number, speed: [number, number]): void {
    for (const w of this.walkers) {
      if (this.rand() >= share) continue;
      w.hurried = true;
      w.speed = speed[0] + this.rand() * (speed[1] - speed[0]);
    }
  }

  /**
   * A hurried car, on a clear straight, pulls out round a slower car in front (or you), passes it
   * and pulls back in (see `overtake.ts`). How far across the road that has it (metres towards the kerb).
   */
  private overtake(w: Walker, i: number, shown: boolean, dt: number): number {
    w.passLimit = Infinity;
    if (!w.hurried || !shown || !this.giveWay || w.shove) {
      w.pass = undefined;
    } else if (w.pass) {
      const them = this.whereIs(w.pass.other);
      if (!them) {
        w.pass = undefined;
      } else {
        const ahead = this.along(i, w.heading, them.x, them.z);
        const blocked = this.oncomingWithin(w, i, GIVE_UP_WITHIN) < GIVE_UP_WITHIN || this.straightAhead(w, 30) < 30
          || (ahead > 0 && them.speed < STILL_MOVING - 1);
        const lane = this.inLane(w, i, -ALONGSIDE, ROOM_AHEAD);
        w.pass = stepPass(w.pass, { ahead, blocked, laneFree: lane.free, still: w.speed * w.pace < 0.5 }, dt) ?? undefined;
        if (w.pass) w.passLimit = passSpeed(w.pass, blocked, lane.free, lane.slowest, w.speed);
      }
    } else if (w.pace > 0.3) {
      const slower = this.slowerAhead(w, i);
      if (slower && wantsToPass(w.speed, slower.speed, slower.gap, this.straightAhead(w, 200), this.oncomingWithin(w, i, 400))
        // ...with room in front of it to pull back in.
        && this.inLane(w, i, slower.gap + 1, slower.gap + BACK_IN_AHEAD + ROOM_AHEAD + 4).free
        // ...and nobody parked along the other side.
        && !this.curbside?.onLeft(this.spots[i * 5], this.spots[i * 5 + 2], Math.sin(w.heading), Math.cos(w.heading))) {
        w.pass = startPass(slower.other);
      }
    }
    const across = w.pass ? passOffset(w.pass, this.keepRight * 2) : 0;
    w.acrossTurn = dt > 0 ? sidewaysTurn((across - w.across) / dt, w.speed * w.pace) : 0;
    w.across = across;
    return across;
  }

  /** Moves car `w` over, in good time, for the cars parked at the curb: `room` is how far right of the line it can be. Returns how far over it is now (nought or less). */
  private goRound(w: Walker, room: number, dt: number): number {
    const over = Math.min(0, room - this.keepRight), step = w.speed * w.pace * MOVE_OVER_RATE * dt;
    // (Only just arrived, it's over already.)
    const now = w.age < 0.1 ? over : w.round + Math.max(-step, Math.min(step, over - w.round));
    w.roundTurn = dt > 0 && w.age >= 0.1 ? sidewaysTurn((now - w.round) / dt, w.speed * w.pace) : 0;
    return (w.round = now);
  }

  /**
   * Whether car `i`'s own lane (wherever across the road it is now) is free of cars and you from
   * `from` to `to` metres ahead of it, and if not, the slowest of those there (m/s).
   */
  private inLane(w: Walker, i: number, from: number, to: number): { free: boolean; slowest: number } {
    const s = this.spots, x = s[i * 5], z = s[i * 5 + 2];
    const fx = Math.sin(w.heading), fz = Math.cos(w.heading);
    const lane = -w.across;
    let free = true, slowest = Infinity;
    const check = (ox: number, oz: number, speed: number) => {
      const ahead = (ox - x) * fx + (oz - z) * fz, side = -(ox - x) * fz + (oz - z) * fx;
      if (ahead < from || ahead > to || Math.abs(side - lane) > 1.8) return;
      free = false;
      slowest = Math.min(slowest, speed);
    };
    const reach = Math.max(Math.abs(from), Math.abs(to)) + 8;
    for (let j = 0; j < this.walkers.length; j++) {
      if (j === i || s[j * 5 + 4] === 0 || Math.abs(s[j * 5] - x) > reach || Math.abs(s[j * 5 + 2] - z) > reach) continue;
      const other = this.walkers[j];
      check(s[j * 5], s[j * 5 + 2], other.shove ? 0 : other.speed * other.pace);
    }
    if (this.player) check(this.player.x, this.player.z, Math.abs(this.player.speed));
    return { free, slowest };
  }

  /** Where car `j` is (as of last frame), or the car you drive for -1; null if gone. */
  private whereIs(j: number): { x: number; z: number; speed: number } | null {
    if (j === -1) return this.player ? { x: this.player.x, z: this.player.z, speed: this.player.speed } : null;
    const w = this.walkers[j];
    if (!w || w.away || this.spots[j * 5 + 4] === 0) return null;
    return { x: this.spots[j * 5], z: this.spots[j * 5 + 2], speed: w.shove ? 0 : w.speed * w.pace };
  }

  /** How far (x, z) is in front of car `i` (as of last frame), along `heading` (metres; negative behind). */
  private along(i: number, heading: number, x: number, z: number): number {
    return (x - this.spots[i * 5]) * Math.sin(heading) + (z - this.spots[i * 5 + 2]) * Math.cos(heading);
  }

  /** The nearest car (or you) in front of car `i` in its own lane, going its way, if any: which, how far and how fast. */
  private slowerAhead(w: Walker, i: number): { other: number; gap: number; speed: number } | null {
    const s = this.spots, x = s[i * 5], z = s[i * 5 + 2];
    const fx = Math.sin(w.heading), fz = Math.cos(w.heading);
    let best: { other: number; gap: number; speed: number } | null = null;
    const consider = (other: number, ox: number, oz: number, heading: number, speed: number) => {
      const gap = (ox - x) * fx + (oz - z) * fz, side = -(ox - x) * fz + (oz - z) * fx;
      if (gap <= 0 || gap > 30 || Math.abs(side) > 1.4 || Math.cos(heading - w.heading) < 0.8) return;
      if (!best || gap < best.gap) best = { other, gap, speed };
    };
    for (let j = 0; j < this.walkers.length; j++) {
      if (j === i || s[j * 5 + 4] === 0 || Math.abs(s[j * 5] - x) > 30 || Math.abs(s[j * 5 + 2] - z) > 30) continue;
      const other = this.walkers[j];
      consider(j, s[j * 5], s[j * 5 + 2], s[j * 5 + 3], other.shove ? 0 : other.speed * other.pace);
    }
    const you = this.player;
    if (you && Math.abs(you.speed) > 2) consider(-1, you.x, you.z, you.heading, Math.abs(you.speed));
    return best;
  }

  /**
   * How far ahead of car `i` the other side of the road is clear (metres, up to `max`): the nearest
   * car on it in front, whichever way it faces, or you anywhere on it.
   */
  private oncomingWithin(w: Walker, i: number, max: number): number {
    const s = this.spots, x = s[i * 5], z = s[i * 5 + 2];
    const fx = Math.sin(w.heading), fz = Math.cos(w.heading);
    // The other side's middle, from where this car is drawn now (it may be part way across already).
    const otherSide = -this.keepRight * 2 - w.across;
    let clear = max;
    const check = (ox: number, oz: number) => {
      const ahead = (ox - x) * fx + (oz - z) * fz, side = -(ox - x) * fz + (oz - z) * fx;
      if (ahead > -6 && ahead < clear && Math.abs(side - otherSide) < 2.6) clear = Math.max(0, ahead);
    };
    for (let j = 0; j < this.walkers.length; j++) {
      if (j === i || s[j * 5 + 4] === 0 || Math.abs(s[j * 5] - x) > max || Math.abs(s[j * 5 + 2] - z) > max) continue;
      check(s[j * 5], s[j * 5 + 2]);
    }
    if (this.player) check(this.player.x, this.player.z);
    for (const bus of this.schoolBuses) for (const end of [-4, 0, 4]) check(bus.x + Math.sin(bus.heading) * end, bus.z + Math.cos(bus.heading) * end);
    return clear;
  }

  /** How far car `w` can go before a junction or a bend (metres, up to `max`). */
  private straightAhead(w: Walker, max: number): number {
    const xz = this.net.xz;
    let run = w.length - w.along, from = w.from, at = w.to;
    while (run < max) {
      const on = this.net.meet[at] === 2 ? this.net.next[at].find((n) => n !== from) : undefined;
      if (on === undefined) break;
      const ix = xz[at * 2] - xz[from * 2], iz = xz[at * 2 + 1] - xz[from * 2 + 1];
      const ox = xz[on * 2] - xz[at * 2], oz = xz[on * 2 + 1] - xz[at * 2 + 1];
      const length = Math.hypot(ox, oz);
      // A bend of more than about 12°.
      if ((ix * ox + iz * oz) / (Math.hypot(ix, iz) * length || 1) < 0.978) break;
      run += length;
      from = at;
      at = on;
    }
    return Math.min(run, max);
  }

  /**
   * Now and then, near the car you drive, drifts towards the middle of the road or the kerb and
   * back (see `wander.ts`). How far it is from its lane's middle for that (metres towards the kerb).
   */
  private wander(w: Walker, i: number, shown: boolean, dt: number): number {
    const player = this.player;
    if (!w.drift && player && shown && !w.shove && !w.pass && w.pace > 0.6
      && Math.hypot(this.spots[i * 5] - player.x, this.spots[i * 5 + 2] - player.z) < DRIFT_NEAR
      && startsDrift(dt, this.rand())) {
      w.drift = newDrift(this.rand(), this.rand(), this.rand());
    }
    let drifted = 0;
    if (w.drift) {
      w.drift.age += dt;
      drifted = driftOffset(w.drift);
      if (w.drift.age >= driftLasts(w.drift)) w.drift = undefined;
    }
    w.driftTurn = dt > 0 ? driftTurn((drifted - w.drifted) / dt, w.speed * w.pace) : 0;
    w.drifted = drifted;
    return drifted;
  }

  /**
   * Reacts to the car you drive, if it's near: slows or stops for you, pulls
   * over, honks; and, after a knock, slides to a stop, sits a moment, honks
   * and drives on.
   */
  private react(w: Walker, i: number, shown: boolean, x: number, z: number, dt: number): void {
    let pace = 1, aside = 0, forYou: number | null = null;
    const player = this.player;
    const away = player ? Math.hypot(player.x - x, player.z - z) : Infinity;
    if (player && shown && away < REACT_WITHIN) {
      const reaction = reactTo({ x, z, heading: w.heading }, player);
      if (reaction.pace < 1) forYou = reaction.pace;
      aside = reaction.aside;
      if (reaction.honk) this.honk(w, x, z, false);
    }
    // Gives way to other traffic (including while easing back into its lane after a knock), or, not looking, may bump into it.
    if (shown && this.giveWay) {
      if (w.dozy && !w.shove) this.bumpInto(w, i, x, z);
      else pace = Math.min(pace, this.giveWayAll(w, i, x, z));
      for (const bus of this.schoolBuses) if (Math.abs(bus.x - x) < 60 && Math.abs(bus.z - z) < 60) pace = Math.min(pace, forSchoolBus({ x, z, heading: w.heading }, bus));
    }
    // Waits behind a car that has stopped for you, or that you knocked.
    if (shown && !this.giveWay && away < QUEUE_WITHIN + 20) {
      for (const b of this.blockers) {
        if (b === i || pace === 0) continue;
        const o = b * 5;
        const ahead = { x: this.spots[o], z: this.spots[o + 2], heading: this.spots[o + 3], speed: 0 };
        pace = Math.min(pace, reactTo({ x, z, heading: w.heading }, ahead).pace);
      }
    }
    // Slowing down for a sharp corner, and pulling away after it.
    if (this.slowForCorners) pace = Math.min(pace, w.cornerPace);
    // Dropping back behind a car to pull back in after a pass.
    if (w.passLimit < w.speed) pace = Math.min(pace, w.passLimit / w.speed);
    if (w.shove) {
      w.shove = settle(w.shove, dt);
      if (shaken(w.shove)) pace = 0;
      else if (!w.honkedAboutShove) {
        w.honkedAboutShove = true;
        w.honkAfter = 0;
        this.honk(w, x + w.shove.ox, z + w.shove.oz, true);
      }
      if (settled(w.shove)) w.shove = undefined;
    }
    // Brakes steadily (for you, once it notices you), pulls away gently; a knock stops it dead.
    const pedals = press({ speed: w.speed * w.pace, noticing: w.noticing, braking: w.braking }, w.speed * pace, forYou === null ? null : w.speed * forYou, w.driver, dt);
    w.pace = pedals.speed / w.speed;
    w.noticing = pedals.noticing;
    w.braking = pedals.braking;
    w.aside += (aside - w.aside) * Math.min(1, dt * 2);
  }

  /** How much of its usual speed car `i`, in its lane at (x, z), drives at for the other traffic (as of last frame). */
  private giveWayAll(w: Walker, i: number, x: number, z: number): number {
    const s = this.spots, me = { x, z, heading: w.heading };
    let pace = 1;
    for (let j = 0; j < this.walkers.length && pace > 0; j++) {
      const o = j * 5;
      if (j === i || s[o + 4] === 0) continue;
      const other = this.walkers[j];
      // (Further, for a car out passing, or one meeting it.)
      const near = w.across < -1 || other.across < -1 ? 60 : 20;
      if (Math.abs(s[o] - x) > near || Math.abs(s[o + 2] - z) > near) continue;
      pace = Math.min(pace, giveWay(me, { x: s[o], z: s[o + 2], heading: s[o + 3], stopped: !!other.shove || other.pace < 0.3, knocked: !!other.shove }, i < j));
      // Out passing, or met by a car that is: both brake rather than meet head-on.
      if (w.across < -1 || other.across < -1) pace = Math.min(pace, meetHeadOn(me, { x: s[o], z: s[o + 2], heading: s[o + 3] }));
    }
    return pace;
  }

  /** A car that isn't looking, touching another car: they bump, spin a little, and both sit a moment and honk. */
  private bumpInto(w: Walker, i: number, x: number, z: number): void {
    const s = this.spots;
    const vx = Math.sin(w.heading) * w.speed * w.pace, vz = Math.cos(w.heading) * w.speed * w.pace;
    for (let j = 0; j < this.walkers.length; j++) {
      const o = j * 5;
      if (j === i || s[o + 4] === 0 || Math.abs(s[o] - x) > 5 || Math.abs(s[o + 2] - z) > 5) continue;
      const knock = knockOn({ x, z, heading: w.heading }, vx, vz, { x: s[o], z: s[o + 2], heading: s[o + 3] });
      if (!knock) continue;
      const { knocked, slider } = knock;
      this.shove(j, { speed: 0, vx: knocked.vx * BUMP_SOFTER, vz: knocked.vz * BUMP_SOFTER, spin: knocked.spin * BUMP_SOFTER });
      // It stops dead (its own lane carries it no further), bouncing off what's left of its speed.
      this.shove(i, { speed: 0, vx: (slider.vx - vx) * BUMP_SOFTER, vz: (slider.vz - vz) * BUMP_SOFTER, spin: -knocked.spin * BUMP_SOFTER * 0.5 });
      w.dozy = false;
      this.bumps++;
      return;
    }
  }

  /** Notes which cars near the car you drive are slowing, stopped or knocked, as of last frame. */
  private findBlockers(shown: number): void {
    this.blockers.length = 0;
    const player = this.player;
    if (!player || this.giveWay) return;
    for (let i = 0; i < shown; i++) {
      const w = this.walkers[i], o = i * 5;
      if ((w.shove || w.pace < 0.9) && Math.hypot(this.spots[o] - player.x, this.spots[o + 2] - player.z) < QUEUE_WITHIN) this.blockers.push(i);
    }
  }

  private honk(w: Walker, x: number, z: number, long: boolean): void {
    if (!this.player || this.clock < w.honkAfter || (!long && this.clock < this.nextHonk)) return;
    w.honkAfter = this.clock + HONK_EVERY;
    this.nextHonk = this.clock + ANY_HONK_EVERY;
    this.honks.push({ x, z, pitch: w.pitch, long });
  }

  /** Knocks car number `i` with a crash: it slides and spins, then sits shaken for a moment. */
  shove(i: number, crash: Crash): void {
    const w = this.walkers[i];
    if (!w) return;
    const s = w.shove ?? freshShove();
    w.shove = { ...s, vx: s.vx + crash.vx, vz: s.vz + crash.vz, spin: s.spin + crash.spin, age: 0 };
    w.honkedAboutShove = false;
    w.pace = 0;
  }

  /** The honks since last asked. */
  takeHonks(): Honk[] {
    const honks = this.honks;
    this.honks = [];
    return honks;
  }
}

/** A small low-poly car, about 4.4 m long, facing +z. */
export function carGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(1.8, 0.75, 4.4).translate(0, 0.65, 0);
  const cabin = new THREE.BoxGeometry(1.55, 0.6, 2.2).translate(0, 1.32, -0.2);
  const merged = mergeGeometries([body.toNonIndexed(), cabin.toNonIndexed()])!;
  // Darker cabin (windows): shade with vertex colours multiplied with the instance colour.
  const count = merged.getAttribute('position').count;
  const shade = new Float32Array(count * 3).fill(1);
  const bodyCount = body.toNonIndexed().getAttribute('position').count;
  for (let i = bodyCount; i < count; i++) shade.set([0.45, 0.5, 0.58], i * 3);
  merged.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  return merged;
}

/**
 * Headlights and tail lights for the cars, shown after dark: a warm white
 * glow at the front of each car and a red one at the back.
 */
/** Two headlamps, then two tail lamps. */
const LAMPS = 4;

class CarLights {
  readonly points: THREE.Points;
  private readonly positions: Float32Array;
  /** how brightly each light shows besides at night: 0 off, 1 a lit brake light */
  private readonly lit: Float32Array;
  readonly night = { value: 0 };

  /** Four lights a car: two headlamps in front, and two tail lamps behind. */
  constructor(count: number) {
    this.positions = new Float32Array(count * LAMPS * 3);
    this.lit = new Float32Array(count * LAMPS);
    const colours = new Float32Array(count * LAMPS * 3);
    for (let i = 0; i < count; i++) {
      colours.set([1, 0.93, 0.75, 1, 0.93, 0.75, 1, 0.12, 0.08, 1, 0.12, 0.08], i * LAMPS * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    geometry.setAttribute('lit', new THREE.BufferAttribute(this.lit, 1).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.ShaderMaterial({
      uniforms: { uNight: this.night, uScale: { value: innerHeight / 2 } },
      vertexShader: `
        uniform float uScale;
        attribute vec3 color;
        attribute float lit;
        varying vec3 vColour;
        varying float vLit;
        varying float vPair;
        ${LAMP_GLOW_PARS}
        void main() {
          vColour = color;
          vLit = lit;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float width = glowWidth(-mv.z) * (1.0 + lit * 0.33);
          gl_Position = glowPlace(mv, width);
          // From far off a car's two headlamps run together, so each shines about half as bright.
          vPair = color.g > 0.5 ? mix(1.0, 0.55, glowFar(-mv.z)) : 1.0;
          gl_PointSize = max(2.0, width * projectionMatrix[1][1] * uScale / -mv.z);
        }`,
      fragmentShader: `
        uniform float uNight;
        varying vec3 vColour;
        varying float vLit;
        varying float vPair;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float glow = smoothstep(1.0, 0.0, d);
          float core = smoothstep(0.45, 0.1, d);
          float shine = max(uNight, vLit * 0.75);
          gl_FragColor = vec4(vColour * (glow * 0.6 + core) * (1.0 + vLit * uNight), (glow * 0.6 + core) * shine * vPair);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.name = 'car-lights';
    this.points.frustumCulled = false;
  }

  /**
   * Puts the lights on the front and back of each car, at the height of the land under them, as
   * the cars lean with it (hidden cars get none), and lights the brake lights of those braking
   * (`brakes`, one number a car).
   */
  update(spots: Float32Array, brakes: Float32Array, heightAt: (x: number, z: number) => number): void {
    const out = this.positions;
    for (let i = 0; i * 5 < spots.length; i++) {
      const x = spots[i * 5], z = spots[i * 5 + 2], heading = spots[i * 5 + 3], size = spots[i * 5 + 4];
      const fx = Math.sin(heading) * size, fz = Math.cos(heading) * size;
      const away = size > 0.5 ? 0 : -1e4; // tuck the lights of a hidden car out of sight
      // Each lamp sits as high over the land beneath it as the car's middle does over the land beneath that.
      const above = spots[i * 5 + 1] - heightAt(x, z) + away;
      const o = i * LAMPS * 3;
      for (const [k, lamp, end] of [[0, HEADLAMP, 1], [1, TAIL_LAMP, -1]] as const) {
        const lx = x + fx * lamp.out * end, lz = z + fz * lamp.out * end, y = heightAt(lx, lz) + above + lamp.up * size;
        // To its right is (-fz, fx).
        const sx = -fz * lamp.side, sz = fx * lamp.side;
        out[o + k * 6] = lx + sx; out[o + k * 6 + 1] = y; out[o + k * 6 + 2] = lz + sz;
        out[o + k * 6 + 3] = lx - sx; out[o + k * 6 + 4] = y; out[o + k * 6 + 5] = lz - sz;
      }
      this.lit[i * LAMPS + 2] = this.lit[i * LAMPS + 3] = brakes[i];
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
    this.points.geometry.getAttribute('lit').needsUpdate = true;
  }
}

/** At a corner, cars are this many times as likely to take a main road as a side street (as busy). */
const MAIN_ROAD_PREFERRED = 2;

const CAR_COLOURS = ['#d9d9d9', '#f4f4f4', '#2f3338', '#7d8590', '#a8323e', '#2d5fa8', '#6d7f56', '#c9a24b', '#4a4f57'];
/** People keep an eye out for the car you drive within this far (metres, east-west and north-south). */
const NOTICE_CARS_WITHIN = 14;
/** Stamping their feet at you, people stamp this many times a second. */
const STAMPS_PER_SECOND = 2.4;

/** How far above the ground cars and people are drawn. */
const CAR_LIFT = 0.3;
const PERSON_LIFT = 0.05;
/** At this walking speed and up (m/s), people take full strides; slower, shorter ones. */
const WALK_FULL_STRIDE = 0.8;

/** The colours of the tops and jackets that change from one walker to the next. */
const CLOTHES = ['#3c6e9f', '#b84a4a', '#4f8a5b', '#d1a43a', '#6b5b95', '#2f3338', '#9fb3c8', '#c46f3c', '#981e32'];

/**
 * Cars on the streets and people on the paths, coming and going with the
 * time of day. While you drive, the cars react to you (see `drive/traffic.ts`).
 */
export class AmbientLife implements ReactiveTraffic {
  readonly group = new THREE.Group();
  private readonly cars: Wanderers;
  private readonly people: Wanderers;
  /** Friends out together: circles chatting and frisbee pairs (see `groupLife.ts`). */
  private readonly groups: GroupLife;
  /** The people out walking and the groups' friends together, for `peopleSpots`. */
  private everyone: Float32Array;
  /** Game day's pairs playing catch, once there are any. */
  private guests: GroupLife | null = null;
  private readonly lights: CarLights;

  constructor(map: MapData, private readonly terrain: Terrain, light: boolean) {
    const carCount = light ? CARS_LIGHT : CARS;
    const streets = map.roads.filter((r) => r.k === 'major' || r.k === 'minor');
    const paths = map.roads.filter((r) => r.k === 'path').map((r) => r.p);
    // Cars and people gather where the town is busy (see `busyness.ts`), and cars keep to the main roads more.
    const busyness = new Busyness(drawsOf(map));
    const driven = roundIslands(streets.map((r) => r.p), CAR_RIGHT, BULB_RADIUS);
    const streetNet = new Network(driven.streets, streets.map((r) => (r.k === 'major' ? MAIN_ROAD_PREFERRED : 1)), driven.loops, waysDriven(driven.streets, streets.map((r) => r.o)));
    const pathNet = new Network(paths);
    streetNet.measure(busyness);
    pathNet.measure(busyness);
    this.cars = new Wanderers(streetNet, [carGeometry()], CAR_COLOURS, carCount, [7, 13], CAR_RIGHT, CAR_LIFT, terrain, carFinish);
    this.cars.giveWay = true;
    this.cars.tilt = true;
    this.cars.slowForCorners = true;
    this.cars.rollWheels();
    this.cars.lightBrakes();
    this.cars.blinkSignals();
    this.cars.hurry(HURRIED_SHARE, HURRIED_SPEED);
    // The storybook people (see `peopleKit.ts`), walking.
    this.people = new Wanderers(pathNet, buildPeople(), CLOTHES, light ? WALKERS_LIGHT : WALKERS, [1.0, 1.6], 0.6, PERSON_LIFT, terrain, peopleFinish);
    this.people.walk(buildPeople('near'), buildPeople('far'));
    this.people.dodgeCars = true;
    this.groups = new GroupLife(gatheringsAbout(map, busyness, light), terrain, CLOTHES, PERSON_LIFT);
    this.everyone = new Float32Array(this.people.spots.length + this.groups.spots.length);
    this.group.add(this.cars.group, this.people.group, this.groups.group);
    this.lights = new CarLights(carCount);
    this.group.add(this.lights.points);
    this.cars.group.name = 'ambient-cars';
    this.people.group.name = 'ambient-people';
  }

  /**
   * `hour` is the time of day in Pullman (0–24), for busier days and quieter nights.
   * Cars and people gather around `target` (the middle of the view), and are
   * hidden when the camera is too far away to see them.
   */
  update(dt: number, hour: number, target: THREE.Vector3, cameraDistance: number, night: number): void {
    this.group.visible = cameraDistance < 1800;
    if (!this.group.visible) return;
    this.lights.night.value = night;
    const busy = trafficAt(hour);
    this.cars.active = busy;
    this.people.active = Math.min(1, busy * 1.1);
    const reach = THREE.MathUtils.clamp(cameraDistance * 1.6, 350, 1400);
    this.cars.update(dt, target.x, target.z, reach);
    this.people.update(dt, target.x, target.z, reach * 0.7);
    this.groups.update(dt, this.people.active, target.x, target.z, reach * 0.7);
    // (Shown by day too, for the brake lights.)
    this.lights.update(this.cars.spots, this.cars.brakes, (x, z) => this.terrain.heightAt(x, z));
  }

  /** The school buses out on their rounds (see `schoolRoutes.ts`). */
  set schoolBuses(buses: readonly SeenBus[]) { this.cars.schoolBuses = buses; }

  /** Draws the traffic with these car shapes (see `trafficCars.ts`) in place of the simple boxes, and their simple ones far off. */
  dressCars(shapes: THREE.BufferGeometry[]): void {
    if (!shapes.length) return;
    this.cars.dress(shapes);
    const far = shapes.map((shape) => shape.userData.far as THREE.BufferGeometry | undefined).filter((shape) => shape !== undefined);
    if (far.length === shapes.length) this.cars.simplerFarOff(far);
  }

  /** Dresses everyone out walking, and their friends, for the weather (game day's guests keep their team's colours on). */
  changeClothes(): void {
    this.people.changeClothes();
    this.groups.changeClothes();
  }

  /** More people out together, for whoever asks to move themselves: they notice your car, and you hear them, like the rest. */
  welcome(guests: GroupLife): void {
    this.guests = guests;
    this.everyone = new Float32Array(this.people.spots.length + this.groups.spots.length + guests.spots.length);
  }

  /** Lets the cars and people cross these bridges on their decks (see `bridges.ts`). */
  useBridges(spans: Span[]): void {
    this.cars.decks = new BridgeDecks(spans.filter((s) => !s.foot), CAR_LIFT);
    this.people.decks = new BridgeDecks(spans.filter((s) => s.foot), PERSON_LIFT);
  }

  /** The car you're driving, while you drive. */
  player: PlayerCar | null = null;

  watch(player: PlayerCar | null): void {
    this.player = player;
    this.cars.player = player;
    this.people.carToDodge = player;
    this.groups.carToDodge = player;
    if (this.guests) this.guests.carToDodge = player;
  }

  takeStartles(): Startle[] {
    // (The groups' friends come after the people out walking in `peopleSpots`.)
    const after = this.people.spots.length / 5;
    const guests = this.guests?.takeStartles().map((s) => ({ ...s, who: s.who + after + this.groups.spots.length / 5 })) ?? [];
    return [...this.people.takeStartles(), ...this.groups.takeStartles().map((s) => ({ ...s, who: s.who + after })), ...guests];
  }

  overheard(x: number, z: number): Overheard | null {
    const guest = this.guests?.overheard(x, z), after = this.people.spots.length / 5;
    if (guest) return { ...guest, who: guest.who + after + this.groups.spots.length / 5, id: -1 - guest.id };
    const heard = this.groups.overheard(x, z);
    return heard && { ...heard, who: heard.who + after };
  }

  shove(car: number, crash: Crash): void {
    this.cars.shove(car, crash);
  }

  /** Has the traffic go round the cars parked along the curbs. */
  goRound(parked: CurbsideCars): void {
    this.cars.curbside = parked;
  }

  takeHonks(): Honk[] {
    return this.cars.takeHonks();
  }

  /** Where the made-up cars are: x, y, z, heading and size (0 when hidden) for each, five numbers a car. */
  get carSpots(): Float32Array {
    return this.cars.spots;
  }

  /** Where the people out walking are, then the friends out together in groups: x, y, z, heading and size (0 when hidden), five numbers each. */
  get peopleSpots(): Float32Array {
    this.everyone.set(this.people.spots);
    this.everyone.set(this.groups.spots, this.people.spots.length);
    if (this.guests) this.everyone.set(this.guests.spots, this.people.spots.length + this.groups.spots.length);
    return this.everyone;
  }

  /** How many groups there are of each kind (for checking). */
  get groupCounts(): { chats: number; frisbees: number; people: number } {
    return this.groups.counts;
  }

  /** Half the drawing height in device pixels, so the car lights stay the right size. */
  set lightScale(value: number) {
    (this.lights.points.material as THREE.ShaderMaterial).uniforms.uScale.value = value;
  }
}

/** How much of the town is out and about at an hour of the day, 0.1 to 1. */
export function trafficAt(hour: number): number {
  const morning = Math.exp(-((hour - 8) ** 2) / 4);
  const evening = Math.exp(-((hour - 17) ** 2) / 5);
  const day = hour > 7 && hour < 20 ? 0.6 : 0;
  return Math.min(1, Math.max(0.1, day + 0.4 * morning + 0.4 * evening));
}
