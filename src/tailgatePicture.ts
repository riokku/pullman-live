import * as THREE from 'three';
import type { ParkingSpace } from './parkedCars';
import { FOOTBALL_CALLS } from './drive/chatter';
import { merged, painted } from './drive/scenery';
import { box, CHEST, CREAM, CRIMSON, GRAY, JERSEY, JERSEY_NAME, lettering, LOGO, logoPatch, NUMBER_ROWS, NUMBERS, painter, Parts, stampLogo, tube, WHITE } from './gameDayKit';
import { GroupLife } from './groupLife';
import { bendJoints, buildPeople, CHILD, gestureArms, peopleFinish, townspeople, walkCycle } from './peopleKit';
import { MOTORHOME, SET_IN, UNDER_THE_AWNING } from './motorhomes';
import { motorhomes } from './motorhomePicture';
import { NearAndFar } from './peopleDetail';
import { seededRandom } from './random';
import { bearing, BOARDS_APART, chant, cornhole, type Doing, ELBOW, friends, gameStretches, GRILL, handAt, type Held, heldBy, type Kind, KINDS, SPEAKER, type Stretch, tailgaters } from './tailgateLife';
import { paintByInstance } from './trafficCars';

const CANOPY = 2.7, CANOPY_HIGH = 2.15, HALF = CANOPY / 2;
/** Which way people's feet are off the ground, as elsewhere in town. */
const LIFT = 0.04;
/** People move within this far of the view (metres); further off they hold still. */
const LIVELY_WITHIN = 130;
const PUFFS = 9;
export type P3 = [number, number, number];

/** One of the townspeople: their shape's number, right hand at rest, shoulders, neck, front and back. */
export interface Look { shape: number; hand: P3; shoulder: P3; hips: number; front: number; back: number; bib: boolean; child: boolean; sits: boolean; free: boolean }
interface Guest { doing: Doing; who: number; /** Whose time they keep: their own, or one shared with a friend. */ beat: number; /** Which side of the GO! COUGS! shout they're on. */ side: number; x: number; y: number; z: number; face: number; look: Look; slot: number; held: Held; prop: number; shirt: number; words: number; jersey: boolean; scarf: number; toss?: { game: number; end: 0 | 1 } }

export class Tailgates {
  readonly group = new THREE.Group();
  readonly solid: { x: number; z: number; r: number }[] = [];
  readonly poles: { x: number; y: number; z: number; turn: number; high: number }[] = [];
  /** The pairs playing catch, who notice your car and call out, or null if there's no room. */
  readonly catchers: GroupLife | null;
  private readonly guests: Guest[] = [];
  private readonly folk: THREE.InstancedMesh[] = [];
  private readonly detail: NearAndFar;
  private readonly props = new Map<Held, THREE.InstancedMesh>();
  private readonly scarves: THREE.InstancedMesh;
  private readonly letters: THREE.InstancedMesh;
  private readonly games: Stretch[];
  private readonly bags: THREE.InstancedMesh | null = null;
  private readonly grills: P3[] = [];
  private readonly smoke: THREE.InstancedMesh | null = null;
  private clock = 0;
  private readonly m = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly tilt = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(spots: readonly ParkingSpace[], private readonly groundAt: (x: number, z: number) => number, open: (x: number, z: number) => boolean, phone: boolean, homes: readonly ParkingSpace[] = []) {
    const random = seededRandom(2027), c = new THREE.Color();
    const looks = townspeople().flatMap((person, i) => (person.garment || person.name === 'fan' ? [{ ...measure(person.shapes.close, i, person.height), bib: person.name === 'grower' }] : []));
    const counts: number[] = [];
    const add = (doing: Doing, x: number, z: number, face: number, toss?: Guest['toss'], side = 0, beat = this.guests.length) => {
      const fit = looks.filter((l) => (doing === 'sit' ? l.sits : true) && (GROWN.has(doing) ? !l.child : true) && (doing === 'cheer' || doing === 'dance' || l.free));
      // (Nobody looks just like the last few to arrive, if there's anyone else who'd do.)
      const lately = this.guests.slice(-3).map((g) => g.look.shape), fresh = fit.filter((l) => !lately.includes(l.shape)), from = fresh.length ? fresh : fit.length ? fit : looks;
      const look = from[Math.floor(random() * from.length)];
      const shirt = random() < 0.68 ? Math.floor(random() * 3) : random() < 0.6 ? 3 + Math.floor(random() * 2) : 5;
      const slot = counts[look.shape] ?? 0, jersey = shirt !== 3 && shirt !== 4 && !look.bib && this.guests.length % 5 < 2;
      counts[look.shape] = slot + 1;
      this.guests.push({ doing, who: this.guests.length, beat, side, x, y: this.groundAt(x, z) + LIFT, z, face, look, slot, held: heldBy(doing), prop: 0, shirt, words: shirtFront(random()), jersey, scarf: random() < 0.4 && !jersey ? 0 : -1, toss });
    };

    // The canopies, and what's under and beside them.
    const tents = this.many(tentShape(), painter(), spots.length), valances = this.many(valanceShape(), lettering(), spots.length);
    const extras: Record<Kind, THREE.Matrix4[]> = { grill: [], party: [], chairs: [] };
    const cells = new Float32Array(spots.length).fill(1), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    spots.forEach((s, i) => {
      const heading = Math.atan2(s.inX, s.inZ), y = this.groundAt(s.x, s.z), kind = KINDS[i % KINDS.length];
      const at = (x: number, z: number) => [s.x + s.inZ * x + s.inX * z, s.z - s.inX * x + s.inZ * z] as const;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, y, s.z), new THREE.Quaternion().setFromAxisAngle(up, heading), one);
      const colour = [CRIMSON[0], CREAM, CRIMSON[1], GRAY[0]][i % 4];
      tents.setMatrixAt(i, m); tents.setColorAt(i, c.set(colour));
      valances.setMatrixAt(i, m); valances.setColorAt(i, c.set(colour === CREAM ? CRIMSON[0] : CREAM));
      extras[kind].push(m);
      this.solid.push({ x: s.x, z: s.z, r: 1.3 });
      const [bx, bz] = at(0, -2);
      this.solid.push({ x: bx, z: bz, r: 0.9 });
      if (i % 2 === 0) { const [px, pz] = at(1.15, 1.7); this.poles.push({ x: px, y, z: pz, turn: random() * 0.5, high: 4.6 }); }
      if (kind === 'grill') { const [gx, gz] = at(GRILL.x, GRILL.z); this.grills.push([gx, y + 1.0, gz]); }
      for (const g of tailgaters(kind, random)) { const [x, z] = at(g.x, g.z); add(g.doing, x, z, heading + g.face, undefined, i % 2); }
      // Two friends out by the lane, where there's room (at every other one on a phone).
      const [fx, fz] = at(0, -3.7);
      if ((phone && i % 2) || !open(fx, fz)) return;
      for (const g of friends(phone ? i / 2 : i)) { const [x, z] = at(g.x, g.z); add(g.doing, x, z, heading + g.face, undefined, i % 2, i); }
      this.solid.push({ x: fx, z: fz, r: 0.55 });
    });
    valances.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 1));
    for (const [kind, shape] of [['grill', grillShape()], ['party', partyShape()], ['chairs', chairsShape()]] as const) {
      const mesh = this.many(shape, painter(), extras[kind].length);
      extras[kind].forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(CRIMSON[0])); });
      mesh.computeBoundingSphere();
      if (kind === 'chairs' && mesh.count) this.group.add(stampLogo(mesh, chairLogos(), () => WHITE));
    }
    tents.name = 'tailgates';
    tents.computeBoundingSphere(); valances.computeBoundingSphere();
    this.group.add(stampLogo(tents, roofLogos(), (i) => (i % 4 === 1 ? CRIMSON[0] : WHITE)));
    // And on the front of each cool box.
    this.group.add(stampLogo(tents, logoPatch(0.28).rotateY(Math.PI).translate(0.95, 0.18, -1.045), () => WHITE));

    // The motorhomes, with a flag each and friends under the awning.
    const parked = motorhomes(homes, groundAt);
    this.group.add(parked.group);
    this.solid.push(...parked.solid);
    for (const s of homes) {
      const heading = Math.atan2(s.inX, s.inZ), at = (x: number, z: number) => [s.x + s.inZ * x + s.inX * z, s.z - s.inX * x + s.inZ * z] as const;
      for (const g of UNDER_THE_AWNING) { const [x, z] = at(g.x, g.z); add(g.doing, x, z, heading + g.face); }
      const [x, z] = at(-MOTORHOME.long / 2 - 0.15, SET_IN - 0.6);
      this.poles.push({ x, y: groundAt(x, z), z, turn: random() * 0.5, high: 5.6 });
    }

    // Catch in every other open stretch, and cornhole in the rest.
    const stretches = gameStretches(spots, open, phone ? 6 : 14);
    this.games = stretches.filter((_, i) => i % 2 === 1);
    const pairs = stretches.filter((_, i) => i % 2 === 0);
    this.catchers = pairs.length ? new GroupLife(pairs.map((s) => ({ kind: 'frisbee', x: s.x, z: s.z, count: 2, across: s.across, busy: 1 })), { heightAt: groundAt }, [...CRIMSON, ...CRIMSON, ...GRAY, CREAM], LIFT, { shape: footballShape(), calls: FOOTBALL_CALLS, emoji: '🏈', looks: looks.map((l) => l.shape) }) : null;
    if (this.catchers) this.group.add(this.catchers.group);
    if (this.games.length) {
      const boards = this.many(boardShape(), painter(), this.games.length * 2);
      this.games.forEach((g, i) => {
        for (const end of [0, 1] as const) {
          const side = end ? 1 : -1, x = g.x + Math.sin(g.across) * side * BOARDS_APART, z = g.z + Math.cos(g.across) * side * BOARDS_APART, face = g.across + (end ? Math.PI : 0);
          boards.setMatrixAt(i * 2 + end, new THREE.Matrix4().compose(new THREE.Vector3(x, groundAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(up, face), one));
          boards.setColorAt(i * 2 + end, c.set(end ? GRAY[0] : CRIMSON[0]));
          this.solid.push({ x, z, r: 0.5 });
          // Whoever's tossing stands beside their own board.
          add('toss', x + Math.cos(face) * 0.85, z - Math.sin(face) * 0.85, face, { game: i, end });
        }
      });
      boards.computeBoundingSphere();
      this.group.add(stampLogo(boards, logoPatch(0.34).rotateX(-Math.PI / 2).translate(0, 0.038, 0.34).rotateX(-0.22).translate(0, 0.17, 0), () => CRIMSON[0]));
      this.bags = this.many(painted(new THREE.BoxGeometry(0.17, 0.06, 0.17), '#e9e4d8'), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), this.games.length, false);
    }

    // Everyone, in their crimson and gray.
    const cloth = new THREE.MeshLambertMaterial({ vertexColors: true });
    paintByInstance(cloth); peopleFinish(cloth); walkCycle(cloth); bendJoints(cloth, ELBOW); gestureArms(cloth);
    buildPeople().forEach((shape, look) => {
      const n = counts[look];
      if (!n) { shape.dispose(); return; }
      for (const [name, size] of [['stride', 2], ['gesture', 2], ['bend', 3]] as const) shape.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
      this.folk[look] = new THREE.InstancedMesh(shape, cloth, n);
    });
    const SHIRTS = [...CRIMSON, ...GRAY, CREAM];
    for (const g of this.guests) this.folk[g.look.shape].setColorAt(g.slot, c.set(SHIRTS[g.shirt]));
    this.detail = new NearAndFar(this.folk, buildPeople('near'), buildPeople('far'));
    this.group.add(this.detail.group);

    // What they're holding and wearing.
    for (const [held, shape] of [['cup', cupShape()], ['hot dog', hotDogShape()], ['spatula', spatulaShape()], ['foam finger', foamFingerShape()], ['phone', phoneShape()]] as const) {
      const holders = this.guests.filter((g) => g.held === held);
      holders.forEach((g, i) => { g.prop = i; });
      if (holders.length) this.props.set(held, this.many(shape, painter(), holders.length, false));
      const mesh = this.props.get(held);
      holders.forEach((_, i) => mesh!.setColorAt(i, c.set(held === 'cup' && i % 3 === 2 ? WHITE : CRIMSON[i % 3])));
      if (held === 'cup' && mesh) {
        const side = () => logoPatch(0.07).rotateX(0.1).translate(0, 0.026, 0.045);
        this.group.add(stampLogo(mesh, merged([side(), side().rotateY(Math.PI)]).translate(0, 0, 0.03), (i) => (i % 3 === 2 ? CRIMSON[0] : WHITE)));
      }
      if (held === 'foam finger' && mesh) {
        const palm = () => logoPatch(0.18).translate(0, 0.145, 0.043);
        this.group.add(stampLogo(mesh, merged([palm(), palm().rotateY(Math.PI)]), () => WHITE));
      }
    }
    let worn = 0;
    for (const g of this.guests) if (g.scarf >= 0) g.scarf = worn++;
    this.scarves = this.many(scarfShape(), painter(), Math.max(1, worn), false);
    for (let i = 0; i < worn; i++) this.scarves.setColorAt(i, c.set(CRIMSON[0]));
    this.letters = this.many(chestShape(), lettering(), this.guests.length * 3, false);
    const cell = new Float32Array(this.guests.length * 3);
    this.guests.forEach((g, i) => {
      // A jersey has its number front and back, and the team's name over it.
      const number = i % NUMBER_ROWS;
      cell[i * 3] = g.jersey ? JERSEY + number : g.words;
      cell[i * 3 + 1] = (g.jersey ? JERSEY : NUMBERS) + number;
      cell[i * 3 + 2] = JERSEY_NAME;
      for (const k of [0, 1, 2]) this.letters.setColorAt(i * 3 + k, c.set(g.shirt < 4 ? WHITE : CRIMSON[0]));
    });
    this.letters.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 1));

    if (this.grills.length) {
      const haze = new THREE.MeshLambertMaterial({ color: '#d9d6d0', transparent: true, opacity: 0.13, depthWrite: false });
      this.smoke = this.many(new THREE.IcosahedronGeometry(0.5, 1), haze, this.grills.length * PUFFS, false);
      this.smoke.castShadow = this.smoke.receiveShadow = false;
    }
    for (const g of this.guests) this.pose(g);
    this.flush();
  }

  /** Call each frame while they're out, with where the view is. */
  update(dt: number, x: number, z: number): void {
    this.clock += dt;
    for (const g of this.guests) if (Math.abs(g.x - x) < LIVELY_WITHIN && Math.abs(g.z - z) < LIVELY_WITHIN) this.pose(g);
    this.fly();
    this.flush();
    this.catchers?.update(dt, 1, x, z, 260);
  }

  private many(shape: THREE.BufferGeometry, material: THREE.Material, count: number, cull = true): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.castShadow = mesh.receiveShadow = cull;
    mesh.frustumCulled = cull;
    mesh.raycast = () => {};
    this.group.add(mesh);
    return mesh;
  }

  private pose(g: Guest): void {
    const b = bearing(g.doing, this.clock, g.beat), { look } = g;
    // A free fist goes up for GO! COUGS!
    if (SHOUTS.has(g.doing)) { const shout = chant(this.clock, g.side); b.left += (2.7 - b.left) * shout; b.leftElbow *= 1 - 0.7 * shout; }
    if (g.toss) {
      const { from, arm } = cornhole(this.clock + g.toss.game * 1.3);
      if (from === g.toss.end) { b.right = arm; b.rightElbow = 0.1; } else { b.right = 0.2; b.rightElbow = 0.4; }
    }
    this.q.setFromAxisAngle(UP, g.face + b.turn);
    if (b.lean) this.q.multiply(this.tilt.setFromAxisAngle(ACROSS, b.lean));
    // Sat down, their hips are at the height of the chair's seat.
    const y = g.y + b.up - b.sit * (look.hips - 0.5);
    this.m.compose(this.p.set(g.x, y, g.z), this.q, this.s.setScalar(1));
    const mesh = this.folk[look.shape], shape = mesh.geometry;
    mesh.setMatrixAt(g.slot, this.m);
    (shape.getAttribute('gesture') as THREE.InstancedBufferAttribute).setXY(g.slot, b.left, b.right);
    (shape.getAttribute('bend') as THREE.InstancedBufferAttribute).setXYZ(g.slot, b.leftElbow, b.rightElbow, b.sit);
    if (g.held) {
      const [hx, hy, hz] = handAt(look.hand, look.shoulder, b.right, b.rightElbow);
      // A cup stays upright until it's tipped; the rest point the way the forearm does.
      const point = g.held === 'cup' ? -b.tip : g.held === 'hot dog' || g.held === 'phone' ? 0 : g.held === 'foam finger' ? Math.PI - (b.right + b.rightElbow) : b.tip;
      this.put(this.props.get(g.held)!, g.prop, hx, hy, hz, point, 0, look.child ? 0.8 : 1);
    }
    const wide = -look.shoulder[0] / 0.17, chest = look.shoulder[1] - (g.jersey ? 0.19 : 0.17), big = g.jersey ? 1.2 : 1;
    // (No lettering over a dungarees bib.)
    this.put(this.letters, g.who * 3, 0, chest, look.front + 0.012, 0, 0, look.bib ? 0 : wide * big);
    this.put(this.letters, g.who * 3 + 1, 0, chest, look.back - 0.012, 0, Math.PI, look.bib ? 0 : wide * 1.15 * big);
    this.put(this.letters, g.who * 3 + 2, 0, look.shoulder[1] - 0.055, look.front + 0.014, 0, 0, g.jersey ? wide * 0.6 : 0);
    if (g.scarf >= 0) this.put(this.scarves, g.scarf, 0, look.shoulder[1] + 0.05, (look.front + look.back) / 2, 0, 0, wide);
  }

  /** Puts something on whoever was just posed, at (x, y, z) on them. */
  private put(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, tip: number, turn: number, size: number): void {
    this.q.setFromAxisAngle(UP, turn).multiply(this.tilt.setFromAxisAngle(ACROSS, tip));
    this.own.compose(this.p.set(x, y, z), this.q, this.s.setScalar(size));
    mesh.setMatrixAt(i, this.own.premultiply(this.m));
  }

  /** The beanbags in the air, and the smoke off the grills. */
  private fly(): void {
    this.games.forEach((g, i) => {
      const { from, flight } = cornhole(this.clock + i * 1.3), side = from ? 1 : -1;
      const k = flight ?? 0, along = side * BOARDS_APART * (1 - 2 * k), x = g.x + Math.sin(g.across) * along, z = g.z + Math.cos(g.across) * along;
      this.bags!.setMatrixAt(i, this.m.compose(this.p.set(x, this.groundAt(x, z) + 0.95 * (1 - k) + 0.3 * k + 4 * 1.5 * k * (1 - k), z), this.q.setFromAxisAngle(UP, k * 9), this.s.setScalar(flight === null ? 0 : 1)));
    });
    this.grills.forEach(([x, y, z], i) => {
      for (let n = 0; n < PUFFS; n++) {
        const age = (this.clock * 0.3 + n / PUFFS + i * 0.37) % 1;
        this.smoke!.setMatrixAt(i * PUFFS + n, this.m.compose(this.p.set(x + Math.sin(age * 4 + i + n) * 0.2 * age + age * 0.7, y + age * 2.6, z + age * 0.3), this.q.identity(), this.s.setScalar((0.12 + 0.6 * age) * Math.min(1, (1 - age) * 3))));
      }
    });
  }

  private flush(): void {
    this.detail.update();
    for (const mesh of [...this.props.values(), this.scarves, this.letters, this.bags, this.smoke]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
  }
}

/** These are for grown-ups: the grill, the chairs, and friends whose hands have to meet. */
const GROWN = new Set<Doing>(['cook', 'sit', 'toast', 'high five', 'selfie']);
/** These join in when the shout goes round. */
const SHOUTS = new Set<Doing>(['drink', 'eat', 'cheer']);
const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0);

/** Finds someone's right hand, shoulder, front and back from their shape, so what they hold and wear fits. */
export function measure(shape: THREE.BufferGeometry, index: number, height: number): Omit<Look, 'bib'> {
  const at = shape.getAttribute('position'), limb = shape.getAttribute('limb'), give = shape.getAttribute('give'), paint = shape.getAttribute('paint');
  const kind = (i: number) => Math.floor(limb.getW(i) + 0.001);
  let shoulder: P3 = [-0.17, 1.2, 0], low = Infinity, hips = 0.75, skirt = false;
  for (let i = 0; i < at.count; i++) {
    const k = kind(i);
    if (k === 6) { shoulder = [limb.getX(i), limb.getY(i), limb.getZ(i)]; low = Math.min(low, at.getY(i)); } else if (k === 1 || k === 2) hips = limb.getY(i);
    if (k === 0 && give.getZ(i) > 0) skirt = true;
  }
  const hand: P3 = [0, 0, 0];
  let n = 0, front = 0.05, back = -0.05;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i), below = shoulder[1] - y;
    if (kind(i) === 6 && y < low + 0.1) { hand[0] += at.getX(i); hand[1] += y; hand[2] += at.getZ(i); n++; }
    if (kind(i) === 0 && paint.getX(i) > 0.5 && Math.abs(at.getX(i)) < 0.12 && below > 0.06 && below < 0.32) { front = Math.max(front, at.getZ(i)); back = Math.min(back, at.getZ(i)); }
  }
  // (A few carry something of their own in a bent arm: their hands aren't free.)
  return { shape: index, hand: hand.map((v) => v / Math.max(1, n)) as P3, shoulder, hips, front, back, child: height < CHILD, sits: !skirt, free: shoulder[1] - low > shoulder[1] * 0.4 };
}

/** A pop-up canopy hung with pennants, over a table of food and a cool box. */
function tentShape(): THREE.BufferGeometry {
  const p = new Parts(), r = HALF * Math.SQRT2 * 1.04;
  p.dyed(new THREE.ConeGeometry(r, 0.75, 4, 1, true).rotateY(Math.PI / 4).translate(0, CANOPY_HIGH + 0.52, 0));
  p.dyed(new THREE.CylinderGeometry(r, r, 0.3, 4, 1, true).rotateY(Math.PI / 4).translate(0, CANOPY_HIGH, 0), '#e8e8e8');
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.own(box(0.06, CANOPY_HIGH, 0.06, x * (HALF - 0.05), CANOPY_HIGH / 2, z * (HALF - 0.05)), '#d8d5cc');
  // Pennants along the two sides.
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const flag = new THREE.ConeGeometry(0.11, 0.24, 3, 1).scale(1, 1, 0.1).rotateX(Math.PI).rotateY(Math.PI / 2).translate(side * (HALF + 0.02), CANOPY_HIGH - 0.27 - 0.06 * Math.sin((i / 8) * Math.PI), -HALF + 0.15 + i * 0.3);
    p.own(flag, [CRIMSON[0], CREAM, GRAY[1]][i % 3]);
  }
  p.own(box(1.7, 0.06, 0.7, 0, 0.78, 0.6), CREAM).own(box(1.72, 0.2, 0.02, 0, 0.69, 0.25), CRIMSON[0]);
  for (const x of [-0.75, 0.75]) p.own(box(0.06, 0.75, 0.6, x, 0.38, 0.6), '#8a6a4a');
  // Chilli, a pie, buns, bottles of ketchup and mustard, and a stack of cups.
  p.own(tube(0.17, 0.11, 0.13, 8, -0.6, 0.88, 0.6), '#c8412f').own(tube(0.18, 0.15, 0.08, 9, -0.12, 0.85, 0.7), '#d99a4b');
  p.own(box(0.34, 0.14, 0.26, 0.3, 0.88, 0.62), '#e0b577');
  p.own(tube(0.03, 0.04, 0.2, 6, 0.02, 0.91, 0.42), '#c8412f').own(tube(0.03, 0.04, 0.2, 6, 0.11, 0.91, 0.42), '#e2b32f');
  p.own(tube(0.05, 0.04, 0.24, 7, 0.68, 0.93, 0.72), CRIMSON[0]).own(tube(0.05, 0.04, 0.17, 7, 0.68, 0.9, 0.5), CRIMSON[0]);
  p.own(box(0.6, 0.36, 0.38, 0.95, 0.18, -0.85), CRIMSON[0]).own(box(0.62, 0.08, 0.4, 0.95, 0.4, -0.85), CREAM);
  return p.done();
}

/** What's on the front of a shirt, for a `roll` from 0 to 1: mostly the Cougar head, or COUGS or PULLMAN. */
const shirtFront = (roll: number) => (roll < 0.6 ? LOGO : roll < 0.8 ? 0 : 2);

/** The Cougar head on each slope of a canopy's roof. */
function roofLogos(): THREE.BufferGeometry {
  const out = HALF * 1.04, slope = Math.atan2(0.75, out), up = 0.36;
  return merged([0, 1, 2, 3].map((side) => logoPatch(0.8).translate(0, 0, 0.012).rotateX(slope - Math.PI / 2)
    .translate(0, CANOPY_HIGH + 0.145 + 0.75 * up, out * (1 - up)).rotateY((side * Math.PI) / 2)));
}

/** Lettering across the front and back of a canopy. */
function valanceShape(): THREE.BufferGeometry {
  const side = () => new THREE.PlaneGeometry(1.7, 0.3).translate(0, CANOPY_HIGH, HALF * 1.04 + 0.012);
  return merged([side(), side().rotateY(Math.PI)]);
}

/** A drum grill with its lid up, and burgers and hot dogs on. */
function grillShape(): THREE.BufferGeometry {
  const p = new Parts(), { x, z } = GRILL;
  p.own(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).rotateY(Math.PI / 2).translate(x, 0.86, z), '#2f3136');
  p.own(box(0.85, 0.02, 0.52, x, 0.87, z), '#6b6e73').own(box(0.8, 0.012, 0.46, x, 0.883, z), '#e2762f');
  for (const leg of [[-0.36, -0.18], [0.36, -0.18], [-0.36, 0.18], [0.36, 0.18]]) p.own(box(0.04, 0.8, 0.04, x + leg[0], 0.4, z + leg[1]), '#44474c');
  p.dyed(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 10, 1, true, 0, Math.PI * 0.8).rotateZ(Math.PI / 2).translate(x, 1.08, z + 0.2));
  for (let i = 0; i < 3; i++) p.own(tube(0.065, 0.065, 0.035, 8, x - 0.28 + i * 0.17, 0.91, z - 0.1), '#7a4228');
  for (let i = 0; i < 4; i++) p.own(new THREE.CapsuleGeometry(0.025, 0.13, 2, 6).rotateX(Math.PI / 2).translate(x - 0.26 + i * 0.09, 0.91, z + 0.12), '#b5482f');
  p.own(box(0.34, 0.03, 0.4, x + 0.62, 0.84, z), '#8a6a4a').own(tube(0.09, 0.09, 0.04, 8, x + 0.62, 0.88, z), CREAM);
  return p.done();
}

/** A speaker on a crate, and a bunch of balloons. */
function partyShape(): THREE.BufferGeometry {
  const p = new Parts(), { x, z } = SPEAKER;
  p.own(box(0.5, 0.4, 0.4, x, 0.2, z), '#8a6a4a').own(box(0.4, 0.62, 0.34, x, 0.72, z), '#2f3136');
  p.own(tube(0.13, 0.13, 0.02, 12, 0, 0, 0).rotateX(Math.PI / 2).translate(x, 0.62, z - 0.18), '#7d8186').own(tube(0.07, 0.07, 0.02, 10, 0, 0, 0).rotateX(Math.PI / 2).translate(x, 0.87, z - 0.18), '#7d8186');
  [[-0.14, 2.5, 0], [0.16, 2.62, 0.08], [0.02, 2.86, -0.08]].forEach(([dx, y, dz], i) => {
    const bx = -HALF - 0.05 + dx, bz = -HALF + dz;
    p.own(new THREE.SphereGeometry(0.17, 9, 7).scale(1, 1.2, 1).translate(bx, y + 0.45, bz), [CRIMSON[0], GRAY[1], CREAM][i]).own(box(0.012, y - 1.35, 0.012, bx, (y + 0.45 + 1.8) / 2, bz), '#d8d5cc');
  });
  return p.done();
}

const CHAIRS = [[-0.65, -0.35], [0.65, 0.35]] as const;
/** The Cougar head on the back of each camp chair. */
function chairLogos(): THREE.BufferGeometry {
  return merged(CHAIRS.map(([x, turn]) => logoPatch(0.34).rotateY(Math.PI).translate(0, 0.72, -0.28).rotateX(-0.12).rotateY(Math.PI + turn).translate(x, 0, -1.85)));
}

/** Two camp chairs, facing out to the lane. */
function chairsShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (const [x, turn] of CHAIRS) {
    const parts: [THREE.BufferGeometry, string | null][] = [[box(0.56, 0.05, 0.5, 0, 0.42, 0.04), null], [box(0.56, 0.56, 0.05, 0, 0.72, -0.25).rotateX(-0.12), null], [box(0.05, 0.04, 0.46, -0.3, 0.64, 0), '#44474c'], [box(0.05, 0.04, 0.46, 0.3, 0.64, 0), '#44474c']];
    for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push([box(0.035, 0.64, 0.035, a * 0.29, 0.32, b * 0.22), '#44474c']);
    for (const [shape, colour] of parts) { shape.rotateY(Math.PI + turn).translate(x, 0, -1.85); if (colour) p.own(shape, colour); else p.dyed(shape); }
  }
  return p.done();
}

/** A cornhole board, its hole towards the back, with a few bags landed on it. */
function boardShape(): THREE.BufferGeometry {
  const p = new Parts(), slope = (shape: THREE.BufferGeometry) => shape.rotateX(-0.22).translate(0, 0.17, 0);
  p.dyed(slope(box(0.62, 0.05, 1.2, 0, 0, 0))).own(slope(box(0.5, 0.01, 1.08, 0, 0.03, 0)), CREAM).own(slope(tube(0.085, 0.085, 0.012, 12, 0, 0.034, -0.36)), '#2f2a2a');
  p.own(slope(box(0.16, 0.05, 0.16, 0.12, 0.06, 0.05)), CRIMSON[1]).own(slope(box(0.16, 0.05, 0.16, -0.14, 0.06, -0.2)), GRAY[0]).own(box(0.16, 0.05, 0.16, 0.42, 0.03, 0.5), CRIMSON[1]);
  return p.done();
}

function cupShape(): THREE.BufferGeometry { return new Parts().dyed(tube(0.05, 0.036, 0.13, 9, 0, 0.03, 0.03)).own(tube(0.053, 0.053, 0.018, 9, 0, 0.096, 0.03), CREAM).done(); }
function hotDogShape(): THREE.BufferGeometry { return new Parts().own(new THREE.CapsuleGeometry(0.036, 0.11, 2, 7).rotateZ(Math.PI / 2).translate(0, 0.03, 0.05), '#e0b577').own(new THREE.CapsuleGeometry(0.022, 0.15, 2, 6).rotateZ(Math.PI / 2).translate(0, 0.058, 0.05), '#b5482f').done(); }
/** A phone held up, its screen to whoever's holding it. */
function phoneShape(): THREE.BufferGeometry { return new Parts().own(box(0.085, 0.17, 0.014, 0, 0.07, 0.03), '#2f3136').own(box(0.072, 0.15, 0.004, 0, 0.07, 0.021), '#8fc3d6').done(); }
function spatulaShape(): THREE.BufferGeometry { return new Parts().own(box(0.02, 0.02, 0.3, 0, 0, 0.14), '#44474c').own(box(0.09, 0.012, 0.11, 0, -0.01, 0.33), '#a3a7ab').done(); }

/** A giant foam hand, one finger up. */
function foamFingerShape(): THREE.BufferGeometry {
  const p = new Parts().dyed(box(0.24, 0.26, 0.08, 0, 0.12, 0)).dyed(new THREE.CapsuleGeometry(0.048, 0.24, 3, 7).translate(0.05, 0.36, 0)).own(box(0.25, 0.05, 0.085, 0, 0.01, 0), CREAM);
  for (const x of [-0.05, -0.1]) p.dyed(new THREE.SphereGeometry(0.05, 7, 5).translate(x + 0.02, 0.25, 0), '#dddddd');
  return p.dyed(new THREE.CapsuleGeometry(0.038, 0.08, 2, 6).rotateZ(0.9).translate(-0.15, 0.16, 0)).done();
}

/** A striped scarf round the neck with its ends down the front. */
function scarfShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (let i = 0; i < 10; i++) {
    const ring = new THREE.TorusGeometry(0.115, 0.04, 6, 2, Math.PI / 5).rotateX(Math.PI / 2).rotateY((i * Math.PI) / 5);
    if (i % 2) p.dyed(ring); else p.own(ring, GRAY[1]);
  }
  for (let i = 0; i < 5; i++) {
    const end = box(0.085, 0.07, 0.03, 0.07, -0.05 - i * 0.07, 0.14 + Math.sin(i * 0.7) * 0.02);
    if (i % 2) p.own(end, GRAY[1]); else p.dyed(end);
  }
  return p.done();
}

/** A football 32 cm long, flying along +z, with its laces. */
export function footballShape(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(0.16, 10, 8).rotateX(Math.PI / 2), at = ball.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const k = 1 - Math.abs(at.getZ(i)) / 0.16; at.setXY(i, at.getX(i) * (0.45 + 0.25 * k), at.getY(i) * (0.45 + 0.25 * k)); }
  const parts = [painted(ball, '#8a4a2a'), painted(box(0.016, 0.012, 0.12, 0, 0.1, 0), CREAM)];
  for (const z of [-0.04, 0, 0.04]) parts.push(painted(box(0.05, 0.012, 0.012, 0, 0.102, z), CREAM));
  return merged(parts);
}

/** The patch of a shirt with its lettering, curved round the chest. */
function chestShape(): THREE.BufferGeometry {
  const patch = new THREE.PlaneGeometry(CHEST.wide, CHEST.high, 6, 1), at = patch.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setZ(i, -1.6 * at.getX(i) ** 2);
  return patch;
}
