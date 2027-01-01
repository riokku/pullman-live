import * as THREE from 'three';
import { Crowd, type Placed, type Visitor } from './crowd';
import type { MapRoad } from './data';
import type { PlayerCar } from './drive/traffic';
import { painter } from './gameDayKit';
import { BAGS } from './schoolRun';
import { armShape, bagShape, busShape, busStands, headlampShape, HINGE, lampShape, nameShape, signPaint, stopShape } from './schoolRunPicture';
import { busWaitsFor, byTheDoor, forSchoolBus, manners, PLANS, poseOf, riderAt, RIDERS, type Round, RoundBus, type Route, routeOf, roundsOn, roundsPreview, type SeenBus } from './schoolRoutes';

/** What a bus needs to know of the other traffic. */
interface Traffic { /** x, y, z, heading and size (0 when hidden) for each car. */ readonly carSpots: Float32Array; readonly player: PlayerCar | null }

/** How far the street's surface is above the ground (m), as for the cars. */
const ROAD = 0.3;
const BUSES_EACH = 2;
/** The people at a stop go on to the next one once their bus is this far off (m). */
const LEFT_BEHIND = 110;
/** After waiting this long for a made-up car, a bus edges past it for a few seconds (s). */
const PATIENCE = 10, EDGING = 4;
/** How long its red lamps flash before driving past is rude (s). */
const FAIR = 2;
const LAMP = { amber: '#ffb52e', red: '#ff4030', off: '#5c2a20' } as const;
/** The riders and the grown-up at each bus's stop. */
const PARTY = RIDERS + 1;

interface Out { bus: RoundBus; seen: SeenBus; /** The stop its people are at, and whether it has called there. */ stop: number; called: boolean; waited: number; told: 'passed' | 'waited' | null; cars: number[] }

/** Draws the school buses on their rounds, and the children at their stops (see `schoolRoutes.ts`). */
export class SchoolRounds {
  readonly group = new THREE.Group();
  /** Where the buses are. Empty when they're not out. */
  readonly seen: SeenBus[] = [];
  private readonly asked = roundsPreview(location.search);
  private today: Round | null = null;
  private round: Round | null = null;
  private out: Out[] = [];
  private routes: Route[] | null = null;
  private crowd: Crowd | null = null;
  private readonly bodies: THREE.InstancedMesh[] = [];
  private readonly arms: THREE.InstancedMesh[] = [];
  private readonly lamps: THREE.InstancedMesh[] = [];
  private readonly swung: number[] = [];
  private readonly at = new THREE.Matrix4();
  private readonly arm = new THREE.Matrix4();
  private readonly colour = new THREE.Color();
  private checkedAt = -Infinity;
  private clock = 0;

  constructor(private readonly roads: readonly MapRoad[], private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'school-rounds';
  }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }, traffic: Traffic | null): void {
    const now = performance.now();
    if (now - this.checkedAt > 5000) {
      this.checkedAt = now;
      this.today = roundsOn(date);
      const round = this.asked === undefined ? this.today : this.asked;
      if (round !== this.round) this.start(round);
    }
    if (!this.round || !this.group.visible) return;
    // (After a long gap, such as the page being in the background, they carry on from where they were.)
    const step = Math.min(dt, 0.1);
    this.clock += step;
    this.out.forEach((o, i) => this.drive(o, i, step, traffic));
    for (const mesh of [...this.bodies, ...this.arms, ...this.lamps]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.crowd?.update(step, view.x, view.z);
  }

  /** What a bus's driver says of how you drove by: once each time it stops. */
  says(car: PlayerCar): string | null {
    for (const o of this.out) {
      const now = manners(car, o.seen);
      // (Nobody could stop in time if the lamps have only just come on.)
      if (now === 'passed' && o.told !== 'passed' && o.bus.standing! > FAIR) { o.told = 'passed'; return '🚌 Stop for a school bus with its red lights flashing!'; }
      if (now === 'waited' && !o.told) { o.told = 'waited'; return '★ The bus driver waves: thank you for stopping!'; }
    }
    return null;
  }

  private start(round: Round | null): void {
    this.round = round;
    this.seen.length = this.out.length = 0;
    for (const child of this.group.children) child.visible = !!round;
    if (!round) return;
    this.routes ??= PLANS.flatMap((plan) => routeOf(plan, this.roads) ?? []);
    this.out = this.routes.flatMap((route) => Array.from({ length: BUSES_EACH }, (_, i) => {
      const bus = new RoundBus(route, (route.length * (i + 0.15)) / BUSES_EACH);
      return { bus, seen: { ...poseNow(bus), speed: 0, red: false }, stop: bus.next, called: false, waited: 0, told: null, cars: [] };
    }));
    this.seen.push(...this.out.map((o) => o.seen));
    if (!this.bodies.length) this.build();
  }

  private build(): void {
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, kind: THREE.InstancedMesh[]) => {
      const mesh = new THREE.InstancedMesh(shape, material, this.out.length);
      for (let i = 0; i < this.out.length; i++) mesh.setColorAt(i, this.colour.set('#ffffff'));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      kind.push(mesh);
      this.group.add(mesh);
    };
    const signs = signPaint();
    many(busShape(), painter(), this.bodies);
    many(nameShape(), signs, this.bodies);
    many(headlampShape(), new THREE.MeshBasicMaterial({ color: '#fff0c2' }), this.bodies);
    many(armShape(), painter(), this.arms);
    many(stopShape(), signs, this.arms);
    for (const side of [-1, 1]) many(lampShape(side), new THREE.MeshBasicMaterial(), this.lamps);
    const people: Visitor[] = this.out.flatMap((_, i) => Array.from({ length: PARTY }, (__, k): Visitor => (
      k < RIDERS ? { act: k % 2 ? 'chat' : 'watch', x: 0, z: 0, face: 0, young: true, worn: BAGS[(i + k) % BAGS.length] } : { act: 'chat', x: 0, z: 0, face: 0, grownUp: true })));
    const crowd = new Crowd(people, this.groundAt, {}, 344, Object.fromEntries(BAGS.map((name, i) => [name, bagShape(['#c0473c', '#3f74a8', '#4f8a5b', '#7a5a9c'][i])])));
    crowd.placing = (n) => this.placed(Math.floor(n / PARTY), n % PARTY);
    this.crowd = crowd;
    this.group.add(crowd.group);
  }

  private drive(o: Out, i: number, dt: number, traffic: Traffic | null): void {
    const { bus, seen } = o;
    const event = bus.update(dt, this.roadAhead(o, dt, traffic));
    if (event?.kind === 'stopped') { o.called = true; o.told = null; }
    if (o.called && bus.next !== o.stop && ((bus.along - bus.route.stops[o.stop] + bus.route.length) % bus.route.length) > LEFT_BEHIND) { o.stop = bus.next; o.called = false; }
    Object.assign(seen, poseNow(bus), { speed: bus.speed, red: bus.lamps === 'red' });

    busStands(seen, (x, z) => this.groundAt(x, z) + ROAD, this.at);
    for (const mesh of [...this.bodies, ...this.lamps]) mesh.setMatrixAt(i, this.at);
    // The stop sign swings out while the red lamps flash, and folds back along its side.
    const was = this.swung[i] ?? 0, swung = this.swung[i] = was + (Number(seen.red) - was) * Math.min(1, dt * 4);
    this.arm.makeRotationY((1 - swung) * (Math.PI / 2)).setPosition(HINGE.x, 0, HINGE.z);
    this.at.multiply(this.arm).multiply(this.arm.makeTranslation(-HINGE.x, 0, -HINGE.z));
    for (const mesh of this.arms) mesh.setMatrixAt(i, this.at);
    const flash = Math.floor(this.clock / 0.5) % 2;
    this.lamps.forEach((mesh, side) => mesh.setColorAt(i, this.colour.set(bus.lamps !== 'off' && flash === side ? LAMP[bus.lamps] : LAMP.off)));
  }

  /** How much of its speed the traffic in front allows. */
  private roadAhead(o: Out, dt: number, traffic: Traffic | null): number {
    const { seen } = o, cars = traffic?.carSpots;
    let forCars = 1, forOthers = 1;
    if (cars) {
      for (let c = 0; c < cars.length; c += 5) {
        if (cars[c + 4] < 0.5 || Math.abs(cars[c] - seen.x) > 30 || Math.abs(cars[c + 2] - seen.z) > 30) continue;
        // How fast a car is going shows in how far it has moved.
        const moved = o.cars[c] === undefined ? 1 : Math.hypot(cars[c] - o.cars[c], cars[c + 2] - o.cars[c + 2]) / Math.max(dt, 0.001);
        o.cars[c] = cars[c]; o.cars[c + 2] = cars[c + 2];
        forCars = Math.min(forCars, busWaitsFor(seen, { x: cars[c], z: cars[c + 2], heading: cars[c + 3], speed: moved }));
      }
    }
    for (const other of this.seen) if (other !== seen && Math.abs(other.x - seen.x) < 40 && Math.abs(other.z - seen.z) < 40) forOthers = Math.min(forOthers, forSchoolBus(seen, { ...other, red: false }));
    if (traffic?.player) forOthers = Math.min(forOthers, busWaitsFor(seen, traffic.player));
    // Two drivers waiting for each other at a corner would be there all day.
    o.waited = forCars < 0.1 || o.waited > PATIENCE ? o.waited + dt : 0;
    if (o.waited > PATIENCE + EDGING) o.waited = 0;
    return o.waited > PATIENCE ? forOthers : Math.min(forCars, forOthers);
  }

  /** Where rider `k` of bus `i` is now, or the grown-up with them. */
  private placed(i: number, k: number): Placed {
    const { bus, stop, called } = this.out[i], grownUp = k === RIDERS;
    const time = !called ? -1 : bus.next === stop && bus.standing !== null ? bus.standing : Infinity;
    const { back, out, walking, seen } = grownUp ? { back: -0.9, out: 2.3, walking: 0, seen: true } as const : riderAt(this.round!, k, time);
    const { x, z, heading } = byTheDoor(bus.route, stop, back, out);
    // Facing the road as they wait, or each other; and the door, or away from it, as they walk.
    const toBus = heading + Math.PI / 2, face = walking ? heading + (walking > 0 ? 0.9 : 0.9 + Math.PI) : grownUp ? toBus + 0.9 : toBus + (k - 1) * 0.5;
    return { x, z, face, walked: Math.hypot(back, out), walking: Math.abs(walking), seen };
  }
}

/** Where a bus is now. */
function poseNow(bus: RoundBus): { x: number; z: number; heading: number } { return poseOf(bus.route, bus.along); }
