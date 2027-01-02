import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Crowd } from './crowd';
import { box, painter, Parts, tube } from './gameDayKit';
import { BAGS, BUS, busesAt, DOOR, LOOPS, type Run, schoolCrowd, schoolPreview, schoolRun } from './schoolRun';

const YELLOW = '#eeaa22', DEEP = '#d8921a', BLACK = '#2c2a2d', GLASS = '#3d5361', WHITE = '#efe9da', CHROME = '#b9bdc0', RED = '#c93a30';
/** The body: how high its floor, its windows' sills and heads, and its roof are (m), and how long its bonnet is. */
const FLOOR = 0.62, SILL = 1.72, HEAD = 2.38, ROOF = 2.98, BONNET = 1.5;
const SIDE = BUS.wide / 2, BACK = -BUS.long / 2, FRONT = BUS.long / 2 - BONNET;

/** The school buses and the children by them: they come by themselves on school days. */
export class SchoolRun {
  /** To hide it all for a while (a fight). What shows and hides with the school day is inside. */
  readonly group = new THREE.Group();
  /** What a car can't drive through, while they're there. */
  readonly solid = LOOPS.flatMap((loop) => busesAt(loop)).flatMap(({ x, z, heading }) => [-4.1, -2, 0, 2, 4.1].map((along) => ({ x: x + Math.sin(heading) * along, z: z + Math.cos(heading) * along, r: SIDE })));
  private readonly things = new THREE.Group();
  private readonly asked = schoolPreview(location.search);
  private today: Run | null = null;
  private readonly crowds = new Map<Run, Crowd>();
  private readonly lamps: THREE.MeshBasicMaterial[] = [];
  private peopleIn = false;
  private built = false;
  private checkedAt = -Infinity;

  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly phone: boolean) {
    this.group.name = 'school-run';
    this.things.visible = false;
    this.group.add(this.things);
  }

  get on(): Run | null { return this.asked === undefined ? this.today : this.asked; }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    const now = performance.now();
    if (this.on && this.group.visible) {
      this.crowds.get(this.on)?.update(dt, view.x, view.z);
      // The red lamps flash by turns while the children get on and off.
      this.lamps.forEach((lamp, i) => lamp.color.set(Math.floor(now / 550) % 2 === i ? '#ff5340' : '#6e1f1a'));
    }
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const was = this.on;
    this.today = schoolRun(date);
    if (this.on !== was || this.things.visible !== !!this.on) this.show();
  }

  private show(): void {
    const on = this.on;
    if (on && !this.built) { this.built = true; this.park(); }
    if (on && this.peopleIn && !this.crowds.has(on)) {
      const crowd = new Crowd(schoolCrowd(on, this.phone), this.groundAt, { paddle: paddleShape() }, 820, { ...Object.fromEntries(BAGS.map((name, i) => [name, bagShape(['#c0473c', '#3f74a8', '#4f8a5b', '#7a5a9c'][i])])), vest: vestShape() });
      this.crowds.set(on, crowd);
      this.things.add(crowd.group);
    }
    for (const [run, crowd] of this.crowds) crowd.group.visible = run === on;
    this.things.visible = !!on;
  }

  private park(): void {
    const white = new THREE.Color('#ffffff'), places = LOOPS.flatMap((loop) => busesAt(loop)).map((bus) => busStands(bus, this.groundAt, new THREE.Matrix4()));
    const many = (shape: THREE.BufferGeometry, material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(shape, material, places.length);
      places.forEach((at, i) => { mesh.setMatrixAt(i, at); mesh.setColorAt(i, white); });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.raycast = () => {};
      this.things.add(mesh);
    };
    many(busShape(), painter());
    many(armShape(), painter());
    const paint = signPaint();
    many(nameShape(), paint);
    many(stopShape(), paint);
    for (const side of [-1, 1]) {
      const lamp = new THREE.MeshBasicMaterial({ color: RED });
      this.lamps.push(lamp);
      many(lampShape(side), lamp);
    }
  }
}

const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1);

/** Puts a bus on the road with its middle at (x, z), level with the ground at both ends. */
export function busStands({ x, z, heading }: { x: number; z: number; heading: number }, groundAt: (x: number, z: number) => number, out: THREE.Matrix4): THREE.Matrix4 {
  const end = (along: number) => groundAt(x + Math.sin(heading) * along, z + Math.cos(heading) * along), front = end(3.4), back = end(-3.4);
  const turned = new THREE.Quaternion().setFromAxisAngle(UP, heading).multiply(new THREE.Quaternion().setFromAxisAngle(ACROSS, Math.atan2(back - front, 6.8)));
  return out.compose(new THREE.Vector3(x, (front + back) / 2, z), turned, ONE);
}

/** The body's outline across, from its floor up, with its roof's rounded shoulders. */
function section(half: number, low: number, high: number): THREE.Shape {
  const round = 0.5, shape = new THREE.Shape().moveTo(-half, low).lineTo(half, low).lineTo(half, high - round);
  for (let i = 1; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); shape.lineTo(half - round * 0.9 * (1 - Math.cos(a)), high - round + round * Math.sin(a)); }
  for (let i = 5; i >= 0; i--) { const a = (i / 5) * (Math.PI / 2); shape.lineTo(-half + round * 0.9 * (1 - Math.cos(a)), high - round + round * Math.sin(a)); }
  return shape;
}

/** A yellow school bus with a bonnet, 10.6 m long, facing +z. Its right side, where the door is, is -x. */
export function busShape(): THREE.BufferGeometry {
  const p = new Parts(), long = FRONT - BACK, middle = (FRONT + BACK) / 2;
  p.own(new THREE.ExtrudeGeometry(section(SIDE, FLOOR, ROOF), { depth: long, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, BACK), YELLOW);
  // The white top, which keeps it cool.
  p.own(new THREE.ExtrudeGeometry(section(SIDE * 0.74, ROOF - 0.5, ROOF + 0.035), { depth: long - 0.5, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, BACK + 0.25), WHITE);
  // Three black rails down each side, and the skirt.
  for (const y of [FLOOR + 0.14, 1.14, SILL - 0.1]) p.own(box(BUS.wide + 0.05, 0.07, long - 0.06, 0, y, middle), BLACK);
  p.own(box(BUS.wide - 0.3, 0.3, long + 0.8, 0, FLOOR - 0.12, middle + 0.4), BLACK);
  // Windows in pairs of sashes, all the way along.
  const panes = 9, first = BACK + 0.35, each = (FRONT - 1.35 - first) / panes;
  for (const side of [-1, 1]) for (let i = 0; i < panes; i++) {
    const z = first + each * (i + 0.5);
    p.own(box(0.05, HEAD - SILL, each - 0.14, side * SIDE, (SILL + HEAD) / 2, z), GLASS).own(box(0.07, 0.04, each - 0.14, side * SIDE, SILL + 0.36, z), BLACK);
  }
  // The driver's window, and the door with its two tall panes.
  p.own(box(0.05, 0.75, 0.9, SIDE, 1.98, FRONT - 0.6), GLASS);
  p.own(box(0.06, 1.95, 0.95, -SIDE, 1.6, DOOR), BLACK);
  for (const z of [-0.23, 0.23]) p.own(box(0.08, 1.7, 0.36, -SIDE, 1.62, DOOR + z), GLASS);
  // The windscreen, over the bonnet, in two halves.
  for (const side of [-1, 1]) p.own(box(SIDE - 0.18, 0.88, 0.05, side * (SIDE / 2 - 0.02), 2.0, FRONT + 0.02), GLASS);
  // The bonnet, narrower and sloping to the grille.
  const nose = new THREE.Shape().moveTo(0, FLOOR - 0.05).lineTo(BONNET, FLOOR - 0.05).lineTo(BONNET, 1.3).lineTo(BONNET - 0.2, 1.47).lineTo(0, 1.62);
  p.own(new THREE.ExtrudeGeometry(nose, { depth: 1.76, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.88, 0, FRONT), YELLOW);
  for (const side of [-1, 1]) p.own(box(0.34, 0.42, 1.25, side * 0.98, 0.94, FRONT + 0.75), DEEP);
  p.own(box(1.05, 0.55, 0.05, 0, 1.0, FRONT + BONNET + 0.01), BLACK);
  for (let i = 0; i < 4; i++) p.own(box(0.95, 0.035, 0.05, 0, 0.82 + i * 0.12, FRONT + BONNET + 0.03), CHROME);
  for (const side of [-1, 1]) p.own(tube(0.13, 0.13, 0.05, 10, 0, 0, 0).rotateX(Math.PI / 2).translate(side * 0.7, 1.06, FRONT + BONNET + 0.02), '#fff3cf');
  p.own(box(2.3, 0.24, 0.16, 0, 0.55, FRONT + BONNET + 0.07), BLACK).own(box(2.36, 0.24, 0.14, 0, 0.62, BACK - 0.06), BLACK);
  // The back: its emergency door and windows.
  p.own(box(0.95, 1.5, 0.05, 0, 1.55, BACK - 0.01), DEEP).own(box(0.7, 0.5, 0.06, 0, 2.02, BACK - 0.02), GLASS).own(box(0.7, 0.4, 0.06, 0, 1.3, BACK - 0.02), GLASS);
  for (const side of [-1, 1]) p.own(box(0.42, 0.55, 0.06, side * 0.82, 2.0, BACK - 0.01), GLASS).own(tube(0.1, 0.1, 0.05, 9, 0, 0, 0).rotateX(Math.PI / 2).translate(side * 0.98, 1.3, BACK - 0.02), RED);
  // The black boards the red lamps are on.
  for (const side of [-1, 1]) for (const z of [FRONT + 0.03, BACK - 0.03]) p.own(box(0.36, 0.3, 0.05, side * 0.9, 2.63, z), BLACK);
  // The mirrors on their arms.
  for (const side of [-1, 1]) p.own(box(0.34, 0.04, 0.04, side * (SIDE + 0.1), 2.15, FRONT + 0.12), BLACK).own(box(0.18, 0.4, 0.08, side * (SIDE + 0.25), 2.0, FRONT + 0.14), BLACK);
  // Wheels: one each side in front, and a wide pair behind.
  for (const side of [-1, 1]) for (const [z, wide] of [[FRONT + 0.75, 0.3], [BACK + 2.4, 0.5]]) {
    p.own(tube(0.5, 0.5, wide, 16, 0, 0, 0).rotateZ(Math.PI / 2).translate(side * (SIDE - wide / 2 + 0.02), 0.5, z), BLACK);
    p.own(tube(0.24, 0.24, 0.04, 10, 0, 0, 0).rotateZ(Math.PI / 2).translate(side * (SIDE + 0.03), 0.5, z), CHROME);
  }
  return p.done();
}

/** The stop sign, swung out from the driver's side. */
export function armShape(): THREE.BufferGeometry {
  const p = new Parts();
  p.own(tube(0.27, 0.27, 0.03, 8, 0, 0, 0).rotateY(Math.PI / 8).rotateX(Math.PI / 2).translate(SIDE + 0.36, 1.5, 2.0), WHITE).own(tube(0.235, 0.235, 0.045, 8, 0, 0, 0).rotateY(Math.PI / 8).rotateX(Math.PI / 2).translate(SIDE + 0.36, 1.5, 2.0), RED);
  p.own(box(0.3, 0.05, 0.05, SIDE + 0.1, 1.5, 2.0), BLACK);
  return p.done();
}

/** Its red lamps on one side, high at each end. */
export function lampShape(side: number): THREE.BufferGeometry {
  const front = new THREE.CircleGeometry(0.11, 12).translate(side * 0.9, 2.63, FRONT + 0.065), back = new THREE.CircleGeometry(0.11, 12).rotateY(Math.PI).translate(side * 0.9, 2.63, BACK - 0.065);
  return new Parts().own(front, '#ffffff').own(back, '#ffffff').done();
}

/** A board showing the signs' upper half (0) or their lower (1). */
function board(wide: number, high: number, half: number): THREE.BufferGeometry {
  const plane = new THREE.PlaneGeometry(wide, high), uv = plane.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) + 1 - half) / 2);
  return plane;
}
/** SCHOOL BUS, over the windscreen and on the back. */
export function nameShape(): THREE.BufferGeometry {
  return mergeGeometries([board(1.38, 0.3, 0).translate(0, 2.64, FRONT + 0.03), board(1.38, 0.3, 0).rotateY(Math.PI).translate(0, 2.64, BACK - 0.03)]);
}
/** The hinge its stop sign swings out on. */
export const HINGE = { x: SIDE, z: 2.0 } as const;
/** Its headlamps, which are always lit on the road. */
export function headlampShape(): THREE.BufferGeometry {
  return mergeGeometries([-1, 1].map((side) => new THREE.CircleGeometry(0.13, 12).translate(side * 0.7, 1.06, FRONT + BONNET + 0.055)));
}
/** STOP, on both sides of its stop sign. */
export function stopShape(): THREE.BufferGeometry {
  return mergeGeometries([board(0.36, 0.15, 1).translate(SIDE + 0.36, 1.5, 2.028), board(0.36, 0.15, 1).rotateY(Math.PI).translate(SIDE + 0.36, 1.5, 1.972)]);
}

export function signPaint(): THREE.Material {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  canvas.width = 512; canvas.height = 224;
  pen.fillStyle = YELLOW; pen.fillRect(0, 0, 512, 112);
  pen.fillStyle = BLACK; pen.font = '900 78px Arial, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
  pen.fillText('SCHOOL BUS', 256, 60, 496);
  pen.fillStyle = RED; pen.fillRect(0, 112, 512, 112);
  pen.fillStyle = WHITE; pen.font = '900 112px Arial, sans-serif';
  pen.fillText('STOP', 256, 174, 480);
  const sheet = new THREE.CanvasTexture(canvas);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: sheet });
}

/** A school bag on the back of someone 1 m tall. */
export function bagShape(colour: string): THREE.BufferGeometry {
  const p = new Parts().own(box(0.25, 0.27, 0.12, 0, 0.5, -0.16), colour).own(box(0.18, 0.12, 0.05, 0, 0.44, -0.235), '#e7dcc4');
  for (const side of [-1, 1]) p.own(box(0.035, 0.2, 0.02, side * 0.085, 0.52, 0.095), colour);
  return p.own(new THREE.TorusGeometry(0.03, 0.009, 4, 8, Math.PI).translate(0, 0.635, -0.14), colour).done();
}

/** The crossing guard's bright vest, for someone 1 m tall. */
function vestShape(): THREE.BufferGeometry {
  const p = new Parts().own(new THREE.CylinderGeometry(0.1, 0.13, 0.25, 12, 1, true).scale(1, 1, 0.8).translate(0, 0.56, 0), '#e6ee3c');
  return p.own(new THREE.CylinderGeometry(0.127, 0.13, 0.03, 12, 1, true).scale(1, 1, 0.8).translate(0, 0.5, 0), WHITE).done();
}

/** A stop paddle, held up. */
function paddleShape(): THREE.BufferGeometry {
  const face = (r: number, deep: number) => tube(r, r, deep, 8, 0, 0, 0).rotateY(Math.PI / 8).rotateX(Math.PI / 2).translate(0, 0.72, 0.06);
  return new Parts().own(tube(0.017, 0.017, 0.75, 6, 0, 0.22, 0.06), '#a87c50').own(face(0.25, 0.02), WHITE).own(face(0.218, 0.03), RED).done();
}
