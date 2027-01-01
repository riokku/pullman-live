import * as THREE from 'three';
import { Crowd } from './crowd';
import { box, CRIMSON, GRAY, painter, Parts, tube } from './gameDayKit';
import { balloonsShape, phoneShape } from './graduationPicture';
import { canopyShape, signPaint, signShape } from './marketPicture';
import { inZone, LONG, movers, moveInOn, moveInPreview, pilesIn, type Ride, type Zone, ZONES } from './moveIn';

const CARD = '#c49a68', TAPE = '#dcc197', GLASS = '#3d5361', DARK = '#2b2a2e', RUBBER = '#2f2d30', CHROME = '#b9bdc0', CREAM = '#f6ecd8', WOOD = '#a5764a';
const PAINTS: Record<Ride, readonly string[]> = { van: ['#5b86a8', '#b9bec0', '#7d3b3f', '#5f7f67', '#d9d3c4'], pickup: ['#a8432f', '#3c5a78', '#e0dccf'], truck: ['#d98a2b', '#3f7a8c'] };
const WORDS = ['WELCOME, COUGS!', 'UNLOADING ONLY'];

/** Move-in weekend: by itself on the day, or whenever its button's pressed. */
export class MoveIn {
  /** To hide it all for a while (a fight). What shows and hides with the day itself is inside. */
  readonly group = new THREE.Group();
  onChange: (() => void) | null = null;
  /** Called once, when it's first set up, with what a car can't drive through. */
  onBuilt: ((solid: { x: number; z: number; r: number }[], on: () => boolean) => void) | null = null;
  private readonly scene = new THREE.Group();
  private asked = moveInPreview(location.search);
  private today = false;
  private crowd: Crowd | null = null;
  private peopleIn = false;
  private checkedAt = -Infinity;

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean) {
    this.group.name = 'move-in';
    this.scene.visible = false;
    this.group.add(this.scene);
  }

  get on(): boolean { return this.asked ?? this.today; }
  toggle(): void { this.asked = !this.on; this.show(); }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible) this.crowd?.update(dt, view.x, view.z);
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const was = this.on;
    this.today = moveInOn(date);
    if (this.on !== was) this.show();
  }

  private show(): void {
    if (this.on && this.peopleIn && !this.crowd) this.setUp();
    this.scene.visible = this.on;
    this.onChange?.();
  }

  private setUp(): void {
    this.crowd = new Crowd(movers(this.phone), this.groundAt, { box: cartonShape(), tub: tubShape(), pillow: pillowShape(), lamp: lampShape(), phone: phoneShape(), balloons: balloonsShape() }, 815);
    this.scene.add(this.crowd.group);
    const rides = ZONES.flatMap((zone) => zone.rides.map(([ride, along]) => ({ ride, ...inZone(zone, along, 0), heading: zone.heading })));
    const shapes: Record<Ride, () => THREE.BufferGeometry> = { van: vanShape, pickup: pickupShape, truck: truckShape };
    for (const ride of Object.keys(shapes) as Ride[]) this.many(shapes[ride](), painter(), rides.filter((r) => r.ride === ride).map((r, i) => ({ at: this.standing(r, LONG[ride] * 0.33), colour: PAINTS[ride][i % PAINTS[ride].length] })));
    const piles = ZONES.flatMap(pilesIn);
    for (const kind of [0, 1]) this.many(pileShape(kind), painter(), piles.filter((p) => p.kind === kind).map((p, i) => ({ at: this.standing(p, 0.5), colour: ['#4f8a8b', '#b8607a', '#d1a43a', '#6b5b95'][i % 4] })));
    const tents = ZONES.flatMap((zone) => (zone.tent ? [{ ...inZone(zone, zone.tent.along, zone.tent.out), heading: zone.heading - Math.PI / 2 }] : []));
    const pitched = tents.map((t) => ({ at: this.standing(t, 0), colour: CRIMSON[0] }));
    this.many(canopyShape(), painter(), pitched);
    this.many(tableShape(), painter(), pitched);
    const boards = ZONES.map((zone) => ({ ...inZone(zone, zone.rides[0][1] - LONG[zone.rides[0][0]] / 2 - 4, 1.4), heading: zone.heading + Math.PI }));
    this.many(boardShape(), painter(), boards.map((b) => ({ at: this.standing(b, 0), colour: GRAY[0] })));
    const signs = signPaint(WORDS, [CRIMSON[0], CRIMSON[1]]);
    this.named(signShape(), signs, pitched, 0);
    this.named(new THREE.PlaneGeometry(0.98, 0.3).rotateX(-0.2).translate(0, 0.72, 0.17), signs, boards.map((b) => ({ at: this.standing(b, 0), colour: '#ffffff' })), 1);
    const round = (zone: Zone) => zone.rides.flatMap(([ride, along]) => [-0.32, 0, 0.32].map((share) => ({ ...inZone(zone, along + share * LONG[ride], 0), r: 1 })));
    this.onBuilt?.([...ZONES.flatMap(round), ...piles.map(({ x, z }) => ({ x, z, r: 0.6 })), ...tents.map(({ x, z }) => ({ x, z, r: 1.5 }))], () => this.on);
  }

  /** On the ground, tipped to lie along it between `reach` in front and behind. */
  private standing({ x, z, heading }: { x: number; z: number; heading: number }, reach: number): THREE.Matrix4 {
    const end = (along: number) => this.groundAt(x + Math.sin(heading) * along, z + Math.cos(heading) * along), front = end(reach), back = end(-reach);
    const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    if (reach) turned.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.atan2(back - front, reach * 2)));
    return new THREE.Matrix4().compose(new THREE.Vector3(x, (front + back) / 2 + 0.03, z), turned, new THREE.Vector3(1, 1, 1));
  }

  private many(shape: THREE.BufferGeometry, material: THREE.Material, places: readonly { at: THREE.Matrix4; colour: string }[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(shape, material, places.length), c = new THREE.Color();
    places.forEach(({ at, colour }, i) => { mesh.setMatrixAt(i, at); mesh.setColorAt(i, c.set(colour)); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => {};
    this.scene.add(mesh);
    return mesh;
  }

  /** Signs, all showing one of `WORDS`. */
  private named(shape: THREE.BufferGeometry, material: THREE.Material, places: readonly { at: THREE.Matrix4; colour: string }[], word: number): void {
    shape.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(places.length).fill(word), 1));
    this.many(shape, material, places.map(({ at }) => ({ at, colour: '#ffffff' }))).castShadow = false;
  }
}

/** A solid `wide` across, from its outline seen from the side: [forward, up] pairs. */
function fromSide(outline: readonly (readonly [number, number])[], wide: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: wide, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(wide / 2, 0, 0);
}

function wheels(p: Parts, half: number, at: readonly number[], r = 0.34): void {
  for (const z of at) for (const side of [-1, 1]) p.own(tube(r, r, 0.24, 12, 0, 0, 0).rotateZ(Math.PI / 2).translate(side * (half - 0.1), r, z), RUBBER).own(tube(r * 0.55, r * 0.55, 0.26, 8, 0, 0, 0).rotateZ(Math.PI / 2).translate(side * (half - 0.1), r, z), CHROME);
}

function lamps(p: Parts, half: number, front: number, back: number, y: number): void {
  for (const side of [-1, 1]) p.own(box(0.3, 0.16, 0.05, side * (half - 0.28), y, front), '#f7e9b8').own(box(0.14, 0.3, 0.05, side * (half - 0.14), y + 0.1, back), '#b8332c');
}

/** A grille, a number plate at each end, and mirrors. */
function trim(p: Parts, half: number, front: number, back: number, y: number, mirror: number): void {
  p.own(box(half * 1.05, 0.2, 0.04, 0, y, front), DARK).own(box(half * 1.05, 0.03, 0.05, 0, y, front + 0.01), CHROME).own(box(0.32, 0.15, 0.03, 0, y - 0.26, front + 0.03), CREAM).own(box(0.32, 0.15, 0.03, 0, y - 0.26, back - 0.03), CREAM);
  for (const side of [-1, 1]) p.own(box(0.2, 0.16, 0.1, side * (half + 0.11), 1.16, mirror), DARK);
}

function carton(p: Parts, w: number, h: number, d: number, x: number, y: number, z: number, turn = 0): void {
  const put = (g: THREE.BufferGeometry) => g.rotateY(turn).translate(x, y + h / 2, z);
  p.own(put(box(w, h, d, 0, 0, 0)), CARD).own(put(box(0.07, h + 0.012, d + 0.012, 0, 0, 0)), TAPE);
}

/** A family van with its back open and boxes to the roof. */
function vanShape(): THREE.BufferGeometry {
  const p = new Parts(), wide = 1.9;
  p.dyed(fromSide([[-2.4, 0.36], [2.38, 0.36], [2.42, 0.84], [1.8, 1.06], [1.0, 1.72], [-2.2, 1.78], [-2.4, 1.1]], wide));
  p.own(fromSide([[-2.02, 1.12], [1.42, 1.12], [0.88, 1.6], [-1.98, 1.64]], wide + 0.02), GLASS);
  for (const z of [-0.85, 0.3]) p.dyed(box(wide + 0.04, 0.56, 0.08, 0, 1.38, z));
  p.own(box(wide - 0.3, 0.82, 0.02, 0, 0, 0).rotateX(-0.87).translate(0, 1.4, 1.42), GLASS);
  p.own(box(wide - 0.24, 1.2, 0.04, 0, 1.1, -2.37), DARK);
  p.dyed(box(wide - 0.1, 0.06, 1.25, 0, 0, -0.62).rotateX(0.22).translate(0, 1.8, -2.25));
  p.own(box(wide - 0.6, 0.03, 0.55, 0, -0.04, -0.72).rotateX(0.22).translate(0, 1.8, -2.25), GLASS);
  carton(p, 0.62, 0.48, 0.5, -0.48, 0.56, -2.3); carton(p, 0.7, 0.42, 0.5, 0.35, 0.56, -2.34); carton(p, 0.5, 0.4, 0.45, 0.3, 0.98, -2.3, 0.12);
  p.own(new THREE.CapsuleGeometry(0.16, 0.42, 3, 8).rotateZ(Math.PI / 2).translate(-0.42, 1.2, -2.35), '#e9e3f2');
  p.own(box(wide + 0.02, 0.1, 4.84, 0, 0.34, 0), DARK);
  lamps(p, wide / 2, 2.4, -2.42, 0.78); trim(p, wide / 2, 2.41, -2.42, 0.76, 1.3); wheels(p, wide / 2, [-1.45, 1.5]);
  return p.done();
}

/** A pickup with a mattress, a chair and boxes in the bed. */
function pickupShape(): THREE.BufferGeometry {
  const p = new Parts(), wide = 1.95;
  p.dyed(fromSide([[-0.25, 0.42], [2.64, 0.42], [2.68, 0.98], [1.5, 1.12], [1.05, 1.76], [-0.2, 1.8]], wide));
  p.own(fromSide([[-0.05, 1.18], [1.28, 1.18], [0.95, 1.64], [-0.02, 1.68]], wide + 0.02), GLASS);
  p.own(box(wide - 0.3, 0.68, 0.02, 0, 0, 0).rotateX(-0.6).translate(0, 1.44, 1.3), GLASS);
  p.dyed(box(wide, 0.16, 2.5, 0, 0.6, -1.45));
  for (const side of [-1, 1]) p.dyed(box(0.08, 0.5, 2.5, side * (wide / 2 - 0.04), 0.86, -1.45));
  p.dyed(box(wide, 0.06, 0.5, 0, 0.64, -2.92)); // the tailgate, down
  p.own(box(0.26, 1.35, 2.0, 0, 0, 0).rotateZ(-0.16).translate(-0.62, 1.36, -1.5), '#eef0f2').own(box(0.27, 0.05, 2.02, 0, 0, 0).rotateZ(-0.16).translate(-0.62, 1.36, -1.5), '#9fb3c8');
  carton(p, 0.7, 0.5, 0.6, 0.3, 0.68, -0.75); carton(p, 0.6, 0.45, 0.55, 0.3, 1.18, -0.8, 0.15); carton(p, 0.75, 0.55, 0.6, 0.32, 0.68, -1.5, -0.08);
  // A desk chair, upside down on top.
  p.own(box(0.46, 0.09, 0.44, 0.3, 1.28, -1.5), '#3c4a5c').own(tube(0.03, 0.03, 0.36, 6, 0.3, 1.5, -1.5), CHROME);
  for (let i = 0; i < 5; i++) p.own(box(0.04, 0.03, 0.28, 0, 0, 0.14).rotateY(i * 1.257).translate(0.3, 1.68, -1.5), DARK);
  p.own(box(0.5, 0.62, 0.48, 0.3, 0.99, -2.3), '#e7e4dc').own(box(0.4, 0.5, 0.02, 0.3, 0.99, -2.55), '#cfd3d2'); // a little fridge
  p.own(box(wide + 0.02, 0.1, 5.2, 0, 0.42, 0), DARK);
  lamps(p, wide / 2, 2.67, -2.72, 0.76); trim(p, wide / 2, 2.67, -2.72, 0.76, 1.2); wheels(p, wide / 2, [-1.7, 1.7], 0.38);
  return p.done();
}

/** A rented moving truck, its back open and its ramp down. */
function truckShape(): THREE.BufferGeometry {
  const p = new Parts(), wide = 2.15, back = -3.4, front = 1.5;
  for (const side of [-1, 1]) p.own(box(0.06, 2.1, front - back, side * (wide / 2 - 0.03), 1.85, (front + back) / 2), CREAM).dyed(box(0.02, 0.5, front - back - 0.5, side * (wide / 2 + 0.005), 1.6, (front + back) / 2));
  p.own(box(wide, 0.06, front - back, 0, 2.9, (front + back) / 2), CREAM).own(box(wide, 0.1, front - back, 0, 0.82, (front + back) / 2), DARK).own(box(wide, 2.1, 0.06, 0, 1.85, front), CREAM);
  p.dyed(fromSide([[1.56, 0.45], [3.32, 0.45], [3.38, 1.1], [2.95, 1.25], [2.5, 2.08], [1.56, 2.12]], 2));
  p.own(fromSide([[1.9, 1.3], [2.78, 1.3], [2.42, 1.94], [1.9, 1.96]], 2.02), GLASS).own(box(1.7, 0.8, 0.02, 0, 0, 0).rotateX(-0.47).translate(0, 1.68, 2.77), GLASS);
  p.own(box(0.95, 0.06, 2.5, 0, 0, -1.22).rotateX(-0.34).translate(-0.3, 0.85, back), CHROME);
  // Inside: a sofa on its end, and boxes to the door.
  p.own(box(0.8, 1.8, 0.8, 0.6, 1.8, -2.1), '#6f8f7a').own(box(0.3, 1.8, 0.2, 0.86, 1.8, -2.6), '#5d7c68');
  carton(p, 0.7, 0.55, 0.6, -0.6, 0.88, -2.6); carton(p, 0.6, 0.5, 0.6, -0.55, 1.43, -2.6, 0.1); carton(p, 0.65, 0.5, 0.5, 0.62, 0.88, -3.05, -0.1);
  p.own(box(1.9, 2, 0.05, 0, 1.85, -1.5), DARK);
  p.own(box(0.9, 0.16, 6.4, 0, 0.55, 0), DARK);
  for (const side of [-1, 1]) p.own(box(0.3, 0.18, 0.05, side * 0.72, 0.8, 3.37), '#f7e9b8').own(box(0.16, 0.16, 0.05, side * 0.95, 0.72, back), '#b8332c');
  trim(p, 1, 3.37, back, 0.9, 2.75);
  wheels(p, 1.05, [-2.1, 2.45], 0.4);
  return p.done();
}

/** What's waiting on the curb: 0 is boxes, a lamp and a plant; 1 a beanbag, a hamper and a rolled rug. Some of it takes its instance's colour. */
function pileShape(kind: number): THREE.BufferGeometry {
  const p = new Parts();
  if (kind === 0) {
    carton(p, 0.6, 0.45, 0.5, -0.15, 0, 0); carton(p, 0.5, 0.38, 0.42, -0.12, 0.45, 0.02, 0.3); carton(p, 0.52, 0.4, 0.45, 0.45, 0, 0.16, -0.25);
    p.dyed(box(0.55, 0.3, 0.4, 0.45, 0.55, 0.16)).own(box(0.58, 0.05, 0.43, 0.45, 0.72, 0.16), '#f4efe2');
    p.own(tube(0.14, 0.1, 0.24, 8, 0.05, 0.12, 0.55), '#b5673f');
    for (let i = 0; i < 7; i++) p.own(new THREE.ConeGeometry(0.07, 0.44, 4).translate(0, 0.22, 0).rotateX(0.5).rotateY(i * 0.9).translate(0.05, 0.22, 0.55), i % 2 ? '#4f8a4b' : '#6aa55c');
    return p.done();
  }
  p.dyed(new THREE.SphereGeometry(0.42, 9, 7).scale(1, 0.72, 1).translate(-0.2, 0.28, 0));
  p.own(tube(0.2, 0.17, 0.55, 9, 0.38, 0.28, 0.2), '#efe6d2').own(new THREE.SphereGeometry(0.18, 7, 5).scale(1, 0.6, 1).translate(0.38, 0.57, 0.2), '#8fa9c4');
  p.dyed(tube(0.11, 0.11, 1.5, 9, 0, 0, 0).rotateZ(Math.PI / 2 - 0.12).translate(0.1, 0.2, -0.5), '#d8c8c0');
  p.own(tube(0.025, 0.025, 1.2, 6, 0.62, 0.62, -0.1), DARK).own(tube(0.1, 0.19, 0.24, 9, 0.62, 1.26, -0.1), '#f2e2b0').own(tube(0.14, 0.15, 0.03, 9, 0.62, 0.02, -0.1), DARK);
  return p.done();
}

/** The volunteers' table, with bottles of water, keys and maps. */
function tableShape(): THREE.BufferGeometry {
  const p = new Parts().own(box(2.1, 0.05, 0.7, 0, 0.78, 0.45), CREAM).dyed(box(2.12, 0.5, 0.03, 0, 0.55, 0.81));
  for (const x of [-0.95, 0.95]) p.own(box(0.05, 0.76, 0.6, x, 0.38, 0.45), WOOD);
  for (let i = 0; i < 8; i++) p.own(tube(0.035, 0.04, 0.2, 6, -0.85 + (i % 4) * 0.12, 0.9, 0.35 + Math.floor(i / 4) * 0.13), '#bcdcea');
  p.own(box(0.32, 0.05, 0.24, 0.1, 0.83, 0.5), '#f7f3e8').own(box(0.3, 0.16, 0.22, 0.7, 0.88, 0.45), GRAY[1]);
  return p.own(box(0.62, 0.38, 0.4, 0.95, 0.19, -0.7), CRIMSON[0]).own(box(0.64, 0.07, 0.42, 0.95, 0.41, -0.7), CREAM).done();
}

/** A folding sign on the pavement. */
function boardShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (const way of [-1, 1]) p.dyed(box(1.05, 1, 0.04, 0, 0, 0).rotateX(way * -0.2).translate(0, 0.5, way * 0.1));
  return p.done();
}

/** The middle of what's carried, from between someone's hands. */
const IN_FRONT = { x: 0, y: 0.06, z: 0.1 };
function cartonShape(): THREE.BufferGeometry { const p = new Parts(); carton(p, 0.5, 0.36, 0.38, IN_FRONT.x, IN_FRONT.y - 0.12, IN_FRONT.z); return p.done(); }
function tubShape(): THREE.BufferGeometry {
  const { x, y, z } = IN_FRONT, p = new Parts().dyed(box(0.52, 0.3, 0.36, x, y, z)).own(box(0.55, 0.05, 0.39, x, y + 0.17, z), '#f4efe2');
  return p.own(new THREE.SphereGeometry(0.15, 7, 5).scale(1.1, 0.6, 1).translate(x, y + 0.24, z), '#efe3ef').done();
}
function pillowShape(): THREE.BufferGeometry {
  const { x, y, z } = IN_FRONT, soft = (dy: number, turn: number) => new THREE.CapsuleGeometry(0.15, 0.34, 3, 9).rotateZ(Math.PI / 2).scale(1, 0.75, 1.15).rotateY(turn).translate(x, y + dy, z);
  return new Parts().own(soft(0, 0), '#f1ece4').dyed(soft(0.2, 0.15)).done();
}
function lampShape(): THREE.BufferGeometry {
  const { x, z } = IN_FRONT;
  return new Parts().own(tube(0.022, 0.022, 0.9, 6, x, 0.25, z), DARK).own(tube(0.1, 0.18, 0.24, 9, x, 0.78, z), '#f2e2b0').own(tube(0.13, 0.14, 0.03, 9, x, -0.2, z), DARK).done();
}
