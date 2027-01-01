import * as THREE from 'three';
import type { FrontDoor } from './houseKit';
import { standingOn } from './parkedCars';
import { hashString, seededRandom } from './random';
import type { Season } from './seasons';
import { paintedFinish } from './storybook';
import { YARD_SHAPES, type YardThing } from './yardShapes';

/**
 * What people keep in their yards (decision 0296): gnomes, flamingos, lawn chairs, barbecues,
 * trampolines and vegetable beds, changing with the seasons: pumpkins and leaf piles in fall,
 * snowmen and sleds when there's snow. All made up, but the same on every visit.
 */

/** Each thing: how much room it needs (m from its middle), where it goes, and when it's out. */
export interface Rules { room: number; yard: 'front' | 'back' | 'driveway' | 'apartments'; out: readonly (Season | 'snow')[]; /** Drawn on the ground: a car goes over it. */ flat?: boolean; /** Lies with the slope, as the cars do. */ sloped?: boolean }

const WARM = ['spring', 'summer'] as const, MILD = ['spring', 'summer', 'fall'] as const, ALWAYS = ['spring', 'summer', 'fall', 'winter', 'snow'] as const;

export const YARD_THINGS: Record<YardThing, Rules> = {
  gnome: { room: 0.4, yard: 'front', out: MILD },
  flamingos: { room: 0.8, yard: 'front', out: WARM },
  birdbath: { room: 0.6, yard: 'front', out: ALWAYS },
  bike: { room: 1, yard: 'front', out: MILD },
  toys: { room: 1, yard: 'front', out: WARM },
  wheelbarrow: { room: 0.9, yard: 'front', out: WARM },
  pumpkins: { room: 0.8, yard: 'front', out: ['fall'] },
  scarecrow: { room: 1, yard: 'front', out: ['fall'] },
  leaves: { room: 1.2, yard: 'front', out: ['fall'] },
  snowman: { room: 0.8, yard: 'front', out: ['snow'] },
  sled: { room: 0.9, yard: 'front', out: ['snow'] },
  chairs: { room: 1.4, yard: 'back', out: MILD },
  barbecue: { room: 0.7, yard: 'back', out: MILD },
  trampoline: { room: 2.4, yard: 'back', out: ALWAYS },
  vegetables: { room: 1.9, yard: 'back', out: MILD },
  laundry: { room: 2.1, yard: 'back', out: WARM },
  picnic: { room: 1.8, yard: 'back', out: MILD },
  paddling: { room: 1.4, yard: 'back', out: ['summer'] },
  woodpile: { room: 1.2, yard: 'back', out: ALWAYS },
  swings: { room: 2.4, yard: 'back', out: ALWAYS },
  // (Where these go is in `drivewayLife.ts`.)
  hoop: { room: 0.6, yard: 'driveway', out: ALWAYS },
  chalk: { room: 1.5, yard: 'driveway', out: WARM, flat: true, sloped: true },
  boat: { room: 1.4, yard: 'driveway', out: ALWAYS, sloped: true },
  shovel: { room: 0.8, yard: 'driveway', out: ['snow'] },
  // (And where these go is in `apartmentLife.ts`.)
  dumpster: { room: 1.7, yard: 'apartments', out: ALWAYS },
  mailboxes: { room: 0.7, yard: 'apartments', out: ALWAYS },
  bikerack: { room: 1.3, yard: 'apartments', out: ALWAYS },
  dogbags: { room: 0.4, yard: 'apartments', out: ALWAYS },
  couch: { room: 1.2, yard: 'apartments', out: MILD },
  cornhole: { room: 2.3, yard: 'apartments', out: MILD },
  hammock: { room: 1.5, yard: 'apartments', out: WARM },
  volleyball: { room: 3.2, yard: 'apartments', out: MILD },
};

const KINDS = Object.keys(YARD_THINGS) as YardThing[];
/** The share of houses with something out front, and out back; some have a second thing. */
const SHARE = { front: 0.85, back: 0.95 }, SECOND = 0.85;
/** How many spots to try for each thing before going without. */
const TRIES = 14;
/** Everything's drawn this much bigger than life, to be noticed from above (as the driving game's mailboxes are). */
const BIGGER = 1.3;

export interface YardSpot { kind: YardThing; x: number; z: number; heading: number }

/**
 * What stands in each house's yard, and where. In one spot by the house there may be different
 * things at different times of year, so a yard isn't empty half the time.
 *
 * @param open whether there's nothing else at a spot (no building, walk, driveway, tree, bush or street)
 */
export function yardSpots(doors: readonly FrontDoor[], open: (x: number, z: number) => boolean): YardSpot[] {
  const taken = new Map<string, { x: number; z: number; room: number }[]>();
  const key = (x: number, z: number) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  const spots: YardSpot[] = [];
  const clear = (x: number, z: number, room: number) => {
    for (let a = 0; a < 8; a++) if (!open(x + Math.cos(a * Math.PI / 4) * room, z + Math.sin(a * Math.PI / 4) * room)) return false;
    for (const dx of [-8, 0, 8]) for (const dz of [-8, 0, 8]) for (const t of taken.get(key(x + dx, z + dz)) ?? []) if (Math.hypot(t.x - x, t.z - z) < t.room + room) return false;
    return open(x, z);
  };
  for (const door of doors) {
    const rand = seededRandom(hashString(`yard:${Math.round(door.x * 4)}:${Math.round(door.z * 4)}`));
    for (const yard of ['front', 'back'] as const) {
      const things = rand() > SHARE[yard] ? 0 : rand() < SECOND ? 2 : 1;
      for (let n = 0; n < things; n++) {
        // One for the mild months, and where that's put away, one for fall and one for the snow.
        const main = pick(KINDS.filter((k) => YARD_THINGS[k].yard === yard && YARD_THINGS[k].out.some((s) => s === 'summer')), rand());
        const filling = (['fall', 'snow'] as const).filter((s) => !YARD_THINGS[main].out.includes(s))
          .flatMap((s) => { const some = KINDS.filter((k) => YARD_THINGS[k].yard === yard && YARD_THINGS[k].out.length === 1 && YARD_THINGS[k].out[0] === s); return some.length ? [pick(some, rand())] : []; });
        const kinds = [main, ...filling], room = Math.max(...kinds.map((k) => YARD_THINGS[k].room)) * BIGGER;
        for (let t = 0; t < TRIES; t++) {
          const along = (rand() - 0.5) * 2 * (yard === 'front' ? 6.5 : 7), out = yard === 'front' ? 1.6 + rand() * 4.5 : behind(door, along, open) + room + 0.5 + rand() * 3;
          const way = yard === 'front' ? 1 : -1;
          const x = door.x + door.nx * out * way - door.nz * along, z = door.z + door.nz * out * way + door.nx * along;
          if (yard === 'front' && Math.abs(along) < 1.2 + room || !clear(x, z, room)) continue;
          const cell = key(x, z), list = taken.get(cell) ?? [];
          taken.set(cell, [...list, { x, z, room }]);
          const heading = Math.atan2(door.nx * way, door.nz * way) + (rand() - 0.5) * 1.2;
          for (const kind of kinds) spots.push({ kind, x, z, heading });
          break;
        }
      }
    }
  }
  return spots;
}

/** How far back from the front door the house's back wall is, `along` to one side. */
function behind(door: FrontDoor, along: number, open: (x: number, z: number) => boolean): number {
  for (let d = 5; d < 24; d += 1) if (open(door.x - door.nx * d - door.nz * along, door.z - door.nz * d + door.nx * along)) return d;
  return 24;
}

function pick<T>(list: readonly T[], r: number): T {
  return list[Math.min(list.length - 1, Math.floor(r * list.length))];
}

/** Things are drawn within this distance of the camera (m, less on phones), picked again each time it has moved this far, up to this many of a kind. */
const WITHIN = 260, MOVED = 25, MOST = 260;
/** A car this close (m, past the thing's own room) sends it flying. */
const CAR = 0.7, GRAVITY = 18;

interface Standing extends YardSpot { matrix: THREE.Matrix4; flight?: { velocity: THREE.Vector3; spin: THREE.Vector3; at: THREE.Vector3; turn: THREE.Quaternion; landed: boolean } }

/** Draws the yards' things near the camera, and sends them flying when a car drives into them. */
export class YardOrnaments {
  readonly group = new THREE.Group();
  private things: Standing[] = [];
  private readonly meshes = new Map<YardThing, THREE.InstancedMesh>();
  private readonly near = new Map<YardThing, Standing[]>();
  private readonly flown = new Set<Standing>();
  private when: Season | 'snow' = 'summer';
  private readonly from = new THREE.Vector3(Infinity, Infinity, Infinity);

  constructor(private readonly groundAt: (x: number, z: number) => number, shadows: boolean, private readonly within = WITHIN) {
    this.group.name = 'yard-ornaments';
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    paintedFinish(material);
    for (const kind of KINDS) {
      const mesh = new THREE.InstancedMesh(YARD_SHAPES[kind]().scale(BIGGER, BIGGER, BIGGER), material, MOST);
      mesh.name = `yard-${kind}`;
      mesh.count = 0;
      mesh.frustumCulled = false; // always round the camera
      mesh.castShadow = mesh.receiveShadow = shadows;
      mesh.raycast = () => {}; // never picked by taps or clicks
      this.meshes.set(kind, mesh);
      this.near.set(kind, []);
      this.group.add(mesh);
    }
  }

  /** Puts the things out in the yards. */
  furnish(spots: readonly YardSpot[]): void {
    this.things = spots.map((s) => this.stand({ ...s, matrix: new THREE.Matrix4() }));
    this.from.setScalar(Infinity);
  }

  /** Where everything in the yards is. */
  get spots(): readonly { x: number; z: number }[] { return this.things; }

  setSeason(season: Season, snow: boolean): void {
    this.when = snow ? 'snow' : season;
    this.from.setScalar(Infinity);
  }

  /** Every frame: shows what's near the camera, and moves whatever a car has hit. */
  update(camera: THREE.Vector3, dt: number, car?: { x: number; z: number; heading: number; speed: number }): void {
    if (!this.group.visible) return;
    if (this.from.distanceTo(camera) > MOVED) this.showNear(camera);
    if (car && Math.abs(car.speed) > 1) this.hit(car);
    if (!this.flown.size) return;
    for (const thing of this.flown) fly(thing, dt, this.groundAt);
    this.draw();
  }

  /** Stands everything back up. */
  tidy(): void {
    for (const thing of this.flown) { thing.flight = undefined; this.stand(thing); }
    this.flown.clear();
    this.draw();
  }

  private stand(t: Standing): Standing {
    if (YARD_THINGS[t.kind].sloped) standingOn(t, this.groundAt, t.matrix);
    else t.matrix.makeRotationY(t.heading).setPosition(t.x, this.groundAt(t.x, t.z), t.z);
    return t;
  }

  private showNear(camera: THREE.Vector3): void {
    this.from.copy(camera);
    for (const list of this.near.values()) list.length = 0;
    const up = camera.y;
    for (const t of this.things) {
      if (Math.abs(t.x - camera.x) > this.within || Math.abs(t.z - camera.z) > this.within || !YARD_THINGS[t.kind].out.includes(this.when)) continue;
      if (Math.hypot(t.x - camera.x, t.matrix.elements[13] - up, t.z - camera.z) > this.within) continue;
      const list = this.near.get(t.kind)!;
      if (list.length < MOST) list.push(t);
    }
    this.draw();
  }

  private draw(): void {
    for (const [kind, list] of this.near) {
      const mesh = this.meshes.get(kind)!;
      list.forEach((t, i) => mesh.setMatrixAt(i, t.matrix));
      if (!list.length && !mesh.count) continue;
      mesh.count = list.length;
      mesh.visible = list.length > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private hit(car: { x: number; z: number; heading: number; speed: number }): void {
    for (const [kind, list] of this.near) {
      if (YARD_THINGS[kind].flat) continue;
      const reach = Math.min(1.6, YARD_THINGS[kind].room) + CAR;
      for (const t of list) {
        if (t.flight || Math.abs(t.x - car.x) > reach || Math.abs(t.z - car.z) > reach || Math.hypot(t.x - car.x, t.z - car.z) > reach) continue;
        const fast = car.speed * (YARD_THINGS[kind].room > 1.5 ? 0.5 : 0.95), aside = Math.random() - 0.5;
        t.flight = {
          at: new THREE.Vector3().setFromMatrixPosition(t.matrix), turn: new THREE.Quaternion().setFromRotationMatrix(t.matrix), landed: false,
          velocity: new THREE.Vector3(Math.sin(car.heading) * fast + aside * 3, 2 + Math.abs(fast) * 0.25, Math.cos(car.heading) * fast - aside * 3),
          spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9),
        };
        this.flown.add(t);
      }
    }
  }
}

const turn = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);

/** Moves a thing that's been hit: up, over and down onto the grass, where it stays. */
function fly(thing: Standing, dt: number, groundAt: (x: number, z: number) => number): void {
  const f = thing.flight!;
  if (f.landed) return;
  f.velocity.y -= GRAVITY * dt;
  f.at.addScaledVector(f.velocity, dt);
  const angle = f.spin.length() * dt;
  if (angle) f.turn.premultiply(turn.setFromAxisAngle(f.spin.clone().normalize(), angle));
  const ground = groundAt(f.at.x, f.at.z) + 0.2;
  if (f.at.y <= ground) { f.at.y = ground; f.landed = true; }
  thing.matrix.compose(f.at, f.turn, ONE);
}
