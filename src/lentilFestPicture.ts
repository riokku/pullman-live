import * as THREE from 'three';
import { Crowd } from './crowd';
import { blanketShape, chairShape, counterShape, drumKit, litAfterDark, tilted } from './fourthPicture';
import { CHAIRS } from './fourth';
import { box, painter, Parts, tube } from './gameDayKit';
import { BAND, BANDSTAND, festivalGoers, festivalStalls, FOODS, GATE, type InThePark, inThePark, lawnPicnics, listeners, MASCOT, parkPreview, PLAYS_TO, VAT } from './lentilFest';
import { archShape, canopyShape, guitarShape, signPaint, signShape } from './marketPicture';

const LENTIL = '#9a9a45', LENTIL_DARK = '#7d8038', RED = '#b8402f', CREAM = '#f6ecd8', GOLD = '#e0a93a', STEEL = '#b4bbc0', WOOD = '#a87c50';
const BLANKETS = [[RED, CREAM], ['#4f8a5b', CREAM], [GOLD, '#b8503c'], ['#3c6e9f', CREAM]] as const;
const ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);

/** Reaney Park's summer days: the Lentil Festival or a Wednesday concert, by themselves on the day, or the festival whenever its button's pressed. */
export class LentilFest {
  /** To hide it all for a while (a fight). What shows and hides with the day itself is inside. */
  readonly group = new THREE.Group();
  /** What a car can't drive through: the picnics, whenever there's music, and the festival's own things. Filled in once they're set up. */
  readonly picnics: { x: number; z: number; r: number }[] = [];
  readonly stands: { x: number; z: number; r: number }[] = [];
  /** Called when something's switched on or off. */
  onChange: (() => void) | null = null;
  /** Called once each, when the picnics and the festival's things are first set up. */
  onBuilt: ((solid: { x: number; z: number; r: number }[], on: () => boolean) => void) | null = null;
  private readonly music = new THREE.Group();
  private readonly festival = new THREE.Group();
  private asked: InThePark | undefined = parkPreview(location.search);
  private today: InThePark = null;
  private listening: Crowd | null = null;
  private eating: Crowd | null = null;
  private paddle: THREE.Object3D | null = null;
  private lentil: THREE.Object3D | null = null;
  private peopleIn = false;
  private checkedAt = -Infinity;
  private clock = 0;

  /** `clear` says whether nothing stands within `r` of a place. */
  constructor(private readonly groundAt: (x: number, z: number) => number, private readonly clear: (x: number, z: number, r: number) => boolean, private readonly phone: boolean) {
    this.group.name = 'lentil-fest';
    this.music.visible = this.festival.visible = false;
    this.group.add(this.music, this.festival);
  }

  get on(): InThePark { return this.asked !== undefined ? this.asked : this.today; }

  /** The button: the festival, or nothing. */
  toggle(): void { this.asked = this.on === 'festival' ? null : 'festival'; this.show(); }

  /** The townspeople have loaded. */
  peopleReady(): void { this.peopleIn = true; this.show(); }

  /** Call each frame with the map's time. `view` is where people are looking. */
  update(date: Date, dt: number, view: { x: number; z: number }): void {
    if (this.on && this.group.visible) {
      this.clock += dt;
      this.listening?.update(dt, view.x, view.z);
      if (this.on === 'festival') {
        this.eating?.update(dt, view.x, view.z);
        // Round and round the vat; and the lentil rocks from foot to foot.
        if (this.paddle) this.paddle.rotation.y = this.clock * 0.9;
        this.lentil?.rotation.set(0, MASCOT.face + 0.2 * Math.sin(this.clock * 0.7), 0.1 * Math.sin(this.clock * 3.2));
      }
    }
    const now = performance.now();
    if (now - this.checkedAt < 5000) return;
    this.checkedAt = now;
    const was = this.on;
    this.today = inThePark(date);
    if (this.on !== was) this.show();
  }

  private show(): void {
    if (this.on && this.peopleIn && !this.listening) this.setUpMusic();
    if (this.on === 'festival' && this.peopleIn && !this.eating) this.setUpFestival();
    this.music.visible = this.on !== null;
    this.festival.visible = this.on === 'festival';
    this.onChange?.();
  }

  private place(x: number, z: number, turn: number): THREE.Matrix4 {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, this.groundAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(UP, turn), ONE);
  }

  private many(group: THREE.Group, shape: THREE.BufferGeometry, material: THREE.Material, at: readonly THREE.Matrix4[], colour: (i: number) => string = () => '#ffffff'): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(shape, litAfterDark(material), at.length), c = new THREE.Color();
    at.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(colour(i))); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  }

  private setUpMusic(): void {
    const spots = lawnPicnics(this.clear, this.phone), deck = this.groundAt(BANDSTAND.x, BANDSTAND.z) + BANDSTAND.deck;
    const gear = this.place(BANDSTAND.x, BANDSTAND.z, PLAYS_TO).setPosition(BANDSTAND.x, deck, BANDSTAND.z);
    this.many(this.music, gearShape(), painter(), [gear]);
    BLANKETS.forEach((colours, look) => {
      const mine = spots.filter((s) => s.look === look);
      if (mine.length) this.many(this.music, blanketShape(colours), painter(), mine.map((s) => tilted(s, this.groundAt)));
    });
    const chairs = spots.flatMap((s) => CHAIRS.map((k) => this.place(s.x + Math.cos(s.turn) * k.x + Math.sin(s.turn) * k.z, s.z - Math.sin(s.turn) * k.x + Math.cos(s.turn) * k.z, Math.PI + s.turn + k.turn)));
    this.many(this.music, chairShape(), painter(), chairs, (i) => ['#3c6e9f', RED, '#4f8a5b', GOLD][Math.floor(i / 2) % 4]);
    const people = listeners(spots, this.phone);
    const standing = (x: number, z: number) => (Math.hypot(x - BANDSTAND.x, z - BANDSTAND.z) < BANDSTAND.reach ? deck : this.groundAt(x, z));
    this.listening = new Crowd(people, standing, { guitar: guitarShape(), bowl: bowlShape() }, 89);
    for (const material of new Set(this.listening.cloth)) litAfterDark(material);
    this.music.add(this.listening.group);
    this.picnics.push(...spots.map(({ x, z }) => ({ x, z, r: 1.3 })), ...people.slice(BAND).filter((v) => v.act === 'dance').map(({ x, z }) => ({ x, z, r: 0.4 })));
    this.onBuilt?.(this.picnics, () => this.on !== null);
  }

  private setUpFestival(): void {
    const { festival } = this, stalls = festivalStalls(this.clear), at = stalls.map((s) => this.place(s.x, s.z, s.heading));
    this.many(festival, canopyShape(), painter(), at, (i) => [LENTIL, GOLD, RED][i % 3]);
    this.many(festival, counterShape(), painter(), at, (i) => [GOLD, LENTIL, GOLD][i % 3]);
    const signs = this.many(festival, signShape(), signPaint(FOODS, [RED, '#4f7a3c', '#8a5a34']), at);
    signs.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(stalls.map((s) => s.food)), 1));
    const vat = this.place(VAT.x, VAT.z, 0), gate = this.place(GATE.x, GATE.z, GATE.heading);
    this.many(festival, vatShape(), painter(), [vat]);
    const paddle = new THREE.Group();
    paddle.position.setFromMatrixPosition(vat);
    this.many(paddle, paddleShape(), painter(), [new THREE.Matrix4()]).frustumCulled = false;
    festival.add(this.paddle = paddle);
    this.many(festival, archShape(), painter(), [gate], () => LENTIL_DARK);
    for (const [words, where] of [['LENTIL FESTIVAL', new THREE.PlaneGeometry(3.3, 0.62).translate(0, 2.62, 0.05)], ['FREE LENTIL CHILI', new THREE.PlaneGeometry(2.6, 0.48).translate(3.1, 2.05, 0.5)]] as const) {
      const sign = this.many(festival, where, signPaint([words], [words.startsWith('FREE') ? RED : LENTIL_DARK]), [words.startsWith('FREE') ? vat : gate]);
      sign.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
    }
    const lentil = new THREE.Group();
    lentil.position.set(MASCOT.x, this.groundAt(MASCOT.x, MASCOT.z), MASCOT.z);
    lentil.rotation.y = MASCOT.face;
    this.many(lentil, lentilShape(), painter(), [new THREE.Matrix4()]).frustumCulled = false;
    festival.add(this.lentil = lentil);

    this.eating = new Crowd(festivalGoers(stalls, this.phone), this.groundAt, { bowl: bowlShape() }, 350);
    for (const material of new Set(this.eating.cloth)) litAfterDark(material);
    festival.add(this.eating.group);
    this.stands.push({ x: VAT.x, z: VAT.z, r: VAT.r + 0.5 }, { x: VAT.x + 3.1, z: VAT.z, r: 1.2 }, { x: MASCOT.x, z: MASCOT.z, r: 0.7 }, ...stalls.map(({ x, z }) => ({ x, z, r: 1.5 })));
    this.onBuilt?.(this.stands, () => this.on === 'festival');
  }
}

/** The band's things on the bandstand's deck: microphones, drums and a speaker each side. */
function gearShape(): THREE.BufferGeometry {
  const p = new Parts();
  for (const [x, z] of [[0, 2.75], [-1.95, 1.85], [2.1, 1.75]]) p.own(tube(0.015, 0.015, 1.3, 5, x, 0.65, z), '#2c2d31').own(new THREE.SphereGeometry(0.05, 7, 5).translate(x, 1.33, z - 0.04), '#4d4f55').own(tube(0.16, 0.18, 0.03, 9, x, 0.02, z), '#2c2d31');
  for (const side of [-1, 1]) p.own(box(0.6, 0.95, 0.5, side * 2.7, 0.48, 0.2), '#2c2d31').own(tube(0.2, 0.2, 0.03, 12, 0, 0, 0).rotateX(Math.PI / 2).translate(side * 2.7, 0.36, 0.46), '#4d4f55');
  drumKit(p, 0, LENTIL_DARK);
  return p.done();
}

/** A paper bowl of chili with a spoon in. */
function bowlShape(): THREE.BufferGeometry {
  return new Parts().own(tube(0.085, 0.05, 0.06, 9, 0, 0.02, 0.05), CREAM).own(tube(0.075, 0.07, 0.015, 9, 0, 0.05, 0.05), '#8f4a24').own(box(0.012, 0.012, 0.15, 0.03, 0.08, 0.09).rotateX(-0.15), CREAM).done();
}

/** A steel vat of chili on a low wooden deck, with its sign's post and a table of bowls beside it. */
function vatShape(): THREE.BufferGeometry {
  const p = new Parts(), { r, high } = VAT;
  p.own(box(3.6, 0.16, 3.4, 0, 0.08, -0.5), WOOD);
  p.own(tube(r, r * 0.94, high, 22, 0, 0.16 + high / 2, 0), STEEL).own(tube(r * 1.04, r * 1.04, 0.07, 22, 0, 0.16 + high, 0), '#d5dadd').own(tube(r * 0.95, r * 0.95, 0.02, 22, 0, 0.21 + high, 0), '#93481f');
  for (const y of [0.45, 0.85]) p.own(tube(r * 1.01, r * 1.0, 0.04, 22, 0, y, 0), '#8f979d');
  // Lentils, beans and green peppers showing on top.
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, out = r * 0.9 * Math.sqrt((i + 0.5) / 46);
    p.own(new THREE.SphereGeometry(0.055, 6, 4).scale(1, 0.45, 1).translate(Math.cos(a) * out, 0.225 + high, Math.sin(a) * out), [LENTIL, '#b5602c', '#6d3318', '#c98a3a', '#5f8a3c'][i % 5]);
  }
  for (const side of [-1, 1]) p.own(new THREE.TorusGeometry(0.13, 0.025, 5, 10, Math.PI).rotateY(Math.PI / 2).rotateZ((-side * Math.PI) / 2).translate(side * r, 0.9, 0), '#8f979d');
  // The table: stacks of bowls, ladles and napkins, under the sign.
  p.own(box(2.5, 0.05, 0.8, 3.1, 0.84, 0), CREAM).own(box(2.5, 0.78, 0.03, 3.1, 0.43, 0.4), RED);
  for (const x of [1.87, 4.33]) p.own(box(0.03, 0.78, 0.78, x, 0.43, 0), RED).own(box(0.07, 2.35, 0.07, x, 1.17, 0.45), WOOD);
  for (let i = 0; i < 4; i++) p.own(tube(0.1, 0.06, 0.16 + 0.05 * (i % 3), 9, 2.15 + i * 0.27, 0.95, -0.1), CREAM);
  for (let i = 0; i < 6; i++) p.own(tube(0.085, 0.05, 0.06, 9, 3.3 + (i % 3) * 0.3, 0.9, i < 3 ? 0.2 : -0.1), CREAM).own(tube(0.075, 0.07, 0.015, 9, 3.3 + (i % 3) * 0.3, 0.93, i < 3 ? 0.2 : -0.1), '#8f4a24');
  return p.done();
}

/** The long paddle that stirs it, leaning on the rim. */
function paddleShape(): THREE.BufferGeometry {
  const lean = (shape: THREE.BufferGeometry) => shape.rotateZ(-0.42).translate(0.35, 0.16 + VAT.high, 0);
  return new Parts().own(lean(tube(0.03, 0.03, 1.7, 6, 0, 0.75, 0)), WOOD).own(lean(box(0.24, 0.4, 0.04, 0, -0.1, 0)), '#96683f').done();
}

/** Somebody dressed as a great big green lentil, waving: white gloves, yellow boots and a grin. */
function lentilShape(): THREE.BufferGeometry {
  const p = new Parts(), y = 1.25;
  p.own(new THREE.SphereGeometry(0.78, 18, 12).scale(1, 1, 0.42).translate(0, y, 0), LENTIL).own(new THREE.TorusGeometry(0.77, 0.035, 6, 26).translate(0, y, 0), LENTIL_DARK);
  for (const side of [-1, 1]) {
    p.own(new THREE.SphereGeometry(0.13, 10, 8).scale(1, 1.25, 0.5).translate(side * 0.2, y + 0.2, 0.3), '#fbf8ef').own(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 1.2, 0.5).translate(side * 0.18, y + 0.18, 0.36), '#2c2a24');
    p.own(tube(0.09, 0.09, 0.5, 8, side * 0.24, 0.35, 0), '#4f5a2c').own(new THREE.SphereGeometry(0.15, 9, 6).scale(1, 0.7, 1.5).translate(side * 0.25, 0.1, 0.07), GOLD);
    p.own(new THREE.SphereGeometry(0.09, 7, 5).scale(1, 0.6, 0.4).translate(side * 0.38, y - 0.03, 0.28), '#c98a5a');
  }
  p.own(new THREE.TorusGeometry(0.25, 0.03, 5, 14, Math.PI * 0.8).rotateZ(Math.PI * 1.1).translate(0, y - 0.05, 0.33), '#4a2a1c');
  // One arm up waving, the other on the hip.
  p.own(tube(0.06, 0.06, 0.5, 7, 0, 0.25, 0).rotateZ(-0.7).translate(0.7, y + 0.1, 0), LENTIL_DARK).own(new THREE.SphereGeometry(0.13, 8, 6).translate(1.06, y + 0.55, 0), '#fbf8ef');
  p.own(tube(0.06, 0.06, 0.45, 7, 0, -0.2, 0).rotateZ(-0.5).translate(-0.72, y - 0.05, 0), LENTIL_DARK).own(new THREE.SphereGeometry(0.12, 8, 6).translate(-0.93, y - 0.45, 0.02), '#fbf8ef');
  return p.done();
}
