import * as THREE from 'three';
import { FIELD, FieldGame, type Footballer } from './fieldPlay';
import { merged } from './drive/scenery';
import { box, CREAM, CRIMSON, GRAY, lettering, logoPatch, NUMBER_ROWS, NUMBERS, painter, Parts, stampLogo, tube, WHITE } from './gameDayKit';
import { bendJoints, gestureArms, LIMB, walkCycle } from './peopleKit';
import { seededRandom } from './random';
import { footballShape } from './tailgatePicture';
import { ELBOW } from './tailgateLife';

/** Joints of the people made here (metres): hips, knees and shoulders, and how far to the side. */
const HIP = 0.86, KNEE = 0.46, SHOULDER = 1.36, HIP_X = 0.12;
/** The home bench and band in the south and east, the visitors' bench in the north, on the grass between the lines and the stands. */
const HOME_BENCH_Z = FIELD.z + 28.6, AWAY_BENCH_Z = FIELD.z - 29.2, BAND = { x: FIELD.x + 60.5, z: FIELD.z, rows: 4, across: 9 };
const SKIN = ['#8d5a3c', '#e0ac85', '#c98f6b'];
/** A helmet's middle and size. */
const HELMET = { y: 1.6, z: -0.01, r: 0.175 };
/** The Cougar head woven into the band's crimson panel is a darker crimson. */
const WOVEN = '#650d1b';
/** The visitors are in plain white and navy, whoever they are. */
const VISITORS = { shirt: '#f2efe8', trousers: '#33415c', helmet: '#33415c' };

/** Someone standing on the sidelines or in the band, and what they do. */
interface Bystander { x: number; z: number; face: number; doing: 'watch' | 'play' | 'drum' | 'conduct' | 'pompoms' | 'referee' }

/** One kind of person, all drawn at once. */
class Squad {
  readonly mesh: THREE.InstancedMesh;
  private readonly stride: THREE.InstancedBufferAttribute;
  private readonly gesture: THREE.InstancedBufferAttribute;
  private readonly bend: THREE.InstancedBufferAttribute;

  constructor(shape: THREE.BufferGeometry, readonly count: number) {
    const cloth = painter();
    walkCycle(cloth); bendJoints(cloth, ELBOW); gestureArms(cloth);
    this.mesh = new THREE.InstancedMesh(shape, cloth, count);
    const many = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size); shape.setAttribute(name, a); return a; };
    this.stride = many('stride', 2); this.gesture = many('gesture', 2); this.bend = many('bend', 3);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => {};
  }

  set(i: number, at: THREE.Matrix4, how: { stride?: number; walking?: number; left: number; right: number; leftElbow: number; rightElbow: number; sit?: number }): void {
    this.mesh.setMatrixAt(i, at);
    this.stride.setXY(i, how.stride ?? 0, how.walking ?? 0);
    this.gesture.setXY(i, how.left, how.right);
    this.bend.setXYZ(i, how.leftElbow, how.rightElbow, how.sit ?? 0);
  }

  moved(): void { for (const a of [this.mesh.instanceMatrix, this.stride, this.gesture, this.bend]) a.needsUpdate = true; }
}

/** Game day on the field itself: two teams playing, their benches, the referees, the marching band and the cheerleaders. */
export class FieldLife {
  readonly group = new THREE.Group();
  private readonly game = new FieldGame(seededRandom(1890));
  private readonly teams: Squad[];
  private readonly others: { squad: Squad; people: Bystander[] }[] = [];
  private readonly numbers: THREE.InstancedMesh;
  private readonly ball: THREE.InstancedMesh;
  private readonly steps = new Float32Array(22);
  private readonly turned = new Float32Array(22);
  private clock = 0;
  private readonly m = new THREE.Matrix4();
  private readonly own = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly tip = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);

  /** `turf` is how high the stadium's playing surface is: flat, and a little above the bare ground. */
  constructor(private readonly turf: number, phone: boolean) {
    const c = new THREE.Color(), random = seededRandom(1919), benched = phone ? 10 : 18;
    const add = (shape: THREE.BufferGeometry, count: number, colours: readonly string[]) => {
      const squad = new Squad(shape, count);
      for (let i = 0; i < count; i++) squad.mesh.setColorAt(i, c.set(colours[i % colours.length]));
      this.group.add(squad.mesh);
      return squad;
    };
    const crowd = (shape: THREE.BufferGeometry, people: Bystander[], colours: readonly string[]) => { this.others.push({ squad: add(shape, people.length, colours), people }); };
    // The Cougar head, on the home team's helmets and collars and the band's chests (decision 0289).
    const print = lettering(), stamp = (patch: () => THREE.BufferGeometry, colour: string, ...squads: Squad[]) => { for (const squad of squads) this.group.add(stampLogo(squad.mesh, patch(), () => colour, print)); };
    // The two elevens share a shape each with their bench.
    const home = playerShape(CRIMSON[0], CRIMSON[0], SKIN[0], CRIMSON[0]), away = playerShape(VISITORS.trousers, VISITORS.helmet, SKIN[1], CREAM);
    this.teams = [add(home, 11, [CRIMSON[0]]), add(away, 11, [VISITORS.shirt])];
    const bench = (z: number, face: number): Bystander[] => Array.from({ length: benched }, (_, i) => ({ x: FIELD.x + (i - (benched - 1) / 2) * 1.7 + (random() - 0.5) * 0.7, z: z + (random() - 0.5) * 1.4, face: face + (random() - 0.5) * 0.7, doing: 'watch' }));
    crowd(playerShape(CRIMSON[0], CRIMSON[0], SKIN[2], CRIMSON[0]), bench(HOME_BENCH_Z, Math.PI), [CRIMSON[0]]);
    stamp(teamLogos, WHITE, this.teams[0], this.others[0].squad);
    crowd(playerShape(VISITORS.trousers, VISITORS.helmet, SKIN[0], CREAM), bench(AWAY_BENCH_Z, 0), [VISITORS.shirt]);
    for (const [k, colour] of [CREAM, VISITORS.trousers].entries()) this.group.add(stampLogo(this.others[k].squad.mesh, merged([numberPatch(0), numberPatch(1)]), () => colour, print, (i) => NUMBERS + ((i + k) * 2) % NUMBER_ROWS));
    // Referees, either side and behind.
    crowd(refereeShape(), [[-9, -12], [9, 13], [-14, 9], [17, -3], [2, -23.5]].map(([x, z]) => ({ x, z, face: Math.atan2(-x, -z), doing: 'referee' as const })), ['#ffffff']);
    // The band in its rows behind the east goal posts, horns at the front and drums at the back, and whoever's leading them.
    const horns: Bystander[] = [], drums: Bystander[] = [], tubas: Bystander[] = [];
    for (let row = 0; row < BAND.rows; row++) for (let n = 0; n < BAND.across; n++) {
      const who = { x: BAND.x + row * 1.7, z: BAND.z + (n - (BAND.across - 1) / 2) * 1.7, face: -Math.PI / 2 };
      if (row === 2 && n % 2 === 0) tubas.push({ ...who, doing: 'watch' }); else if (row === 3) drums.push({ ...who, doing: 'drum' }); else horns.push({ ...who, doing: 'play' });
    }
    crowd(bandShape('horn'), horns, [CRIMSON[0]]);
    crowd(bandShape('drum'), drums, [CRIMSON[0]]);
    crowd(bandShape('tuba'), tubas, [CRIMSON[0]]);
    crowd(bandShape('none'), [{ x: BAND.x - 2.6, z: BAND.z, face: Math.PI / 2, doing: 'conduct' }], [CRIMSON[0]]);
    stamp(() => onChest(logoPatch(0.15).translate(0, 1.205, 0.013), 1), WOVEN, ...this.others.slice(-4).map((o) => o.squad));
    // Cheerleaders on both sides of the home bench, facing the stand behind it.
    const cheer: Bystander[] = [-27, 27].flatMap((mid) => Array.from({ length: 6 }, (_, i) => ({ x: FIELD.x + mid + (i - 2.5) * 1.6, z: HOME_BENCH_Z + (i % 2) * 1.1, face: 0, doing: 'pompoms' as const })));
    crowd(cheerleaderShape(), cheer, [CRIMSON[0]]);

    this.numbers = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.08, 0.27), print, 44);
    this.numbers.geometry.setAttribute('cell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: 44 }, (_, i) => NUMBERS + (Math.floor(i / 2) * 3) % NUMBER_ROWS), 1));
    for (let i = 0; i < 44; i++) this.numbers.setColorAt(i, c.set(i < 22 ? CREAM : VISITORS.trousers));
    this.ball = new THREE.InstancedMesh(footballShape(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 1);
    this.numbers.frustumCulled = this.ball.frustumCulled = false;
    this.group.add(this.numbers, this.ball);
    this.update(0);
  }

  /** How much the crowd has to shout about, 0 to 1. */
  get joy(): number { return this.game.joy; }

  update(dt: number): void {
    this.clock += dt;
    this.game.update(dt);
    this.game.players.forEach((p, i) => this.pose(p, i, dt));
    for (const team of this.teams) team.moved();
    this.others.forEach(({ squad, people }, k) => { people.forEach((who, i) => this.stand(squad, who, i, i + k * 7)); squad.moved(); });
    const { ball } = this.game, holder = ball.held === null ? null : this.game.players[ball.held];
    // Tucked under an arm, or in the air.
    this.p.set(ball.x, this.turf + ball.y, ball.z);
    if (holder) { this.p.x += Math.sin(holder.heading) * 0.24 - Math.cos(holder.heading) * 0.2; this.p.z += Math.cos(holder.heading) * 0.24 + Math.sin(holder.heading) * 0.2; }
    this.ball.setMatrixAt(0, this.m.compose(this.p, this.q.setFromAxisAngle(UP, holder ? holder.heading : (this.game.play.from.way * Math.PI) / 2), this.one));
    this.ball.instanceMatrix.needsUpdate = this.numbers.instanceMatrix.needsUpdate = true;
  }

  private pose(p: Footballer, i: number, dt: number): void {
    const turn = Math.atan2(Math.sin(p.heading - this.turned[i]), Math.cos(p.heading - this.turned[i]));
    this.turned[i] += turn * (dt ? Math.min(1, dt * 7) : 1);
    this.steps[i] = (this.steps[i] + (dt * p.speed * Math.PI * 2) / (1.25 + p.speed * 0.12)) % (Math.PI * 2);
    const running = Math.min(1.7, p.speed / 3), hop = p.cheer * 0.28 * Math.abs(Math.sin(this.clock * 6 + i)), carrying = this.game.ball.held === i;
    this.q.setFromAxisAngle(UP, this.turned[i]).multiply(this.tip.setFromAxisAngle(ACROSS, p.down * 1.5 + (1 - p.down) * (0.1 * Math.min(1, p.speed / 5) + 0.42 * p.crouch)));
    this.p.set(p.x, this.turf + hop + p.down * 0.16 - p.crouch * (1 - p.down) * 0.06, p.z);
    this.m.compose(this.p, this.q, this.one);
    const swing = 0.6 * Math.sin(this.steps[i]) * Math.min(1, running), up = p.cheer * 2.7 + p.crouch * 1.0;
    this.teams[i < 11 ? 0 : 1].set(i % 11, this.m, {
      stride: this.steps[i], walking: running, left: up + swing * (1 - p.cheer) + p.down * 1.6, right: up + p.down * 1.6 + (carrying ? 0.35 : -swing * (1 - p.cheer)),
      leftElbow: p.crouch ? 0.4 : 1.1 * Math.min(1, running) + 0.2, rightElbow: carrying ? 1.7 : p.crouch ? 0.4 : 1.1 * Math.min(1, running) + 0.2,
    });
    for (const side of [0, 1]) this.numbers.setMatrixAt(i * 2 + side, this.own.makeRotationY(side * Math.PI).setPosition(0, 1.16, side ? -0.187 : 0.187).premultiply(this.m));
  }

  private stand(squad: Squad, who: Bystander, i: number, seed: number): void {
    const t = this.clock, beat = t * Math.PI * 4 * 0.98, joy = this.game.joy;
    let { x, z } = who, up = 0, face = who.face, left = 0.1, right = 0.1, leftElbow = 0.3, rightElbow = 0.3, stride = 0, walking = 0;
    if (who.doing === 'watch') { up = joy * 0.2 * Math.abs(Math.sin(t * 6 + seed)); left = right = joy * 2.6; face += 0.15 * Math.sin(t * 0.4 + seed); leftElbow = rightElbow = 0.3 + 0.6 * Math.max(0, Math.sin(seed * 2.4)) * (1 - joy); } else if (who.doing === 'play') { left = right = 1.0; leftElbow = rightElbow = 1.05; face += 0.12 * Math.sin(beat / 4); } else if (who.doing === 'drum') { left = 0.45 + 0.2 * Math.max(0, Math.sin(beat)); right = 0.45 + 0.2 * Math.max(0, -Math.sin(beat)); leftElbow = rightElbow = 0.9; } else if (who.doing === 'conduct') { left = 1.6 + 0.5 * Math.sin(beat / 2); right = 1.6 + 0.5 * Math.sin(beat / 2 + 0.6); leftElbow = rightElbow = 0.5; } else if (who.doing === 'pompoms') {
      // Arms up, down and one at a time, hopping on the beat.
      const move = Math.floor(t / 4) % 3, high = 2.7, swing = 0.5 + 0.5 * Math.sin(beat / 2);
      left = move === 1 ? high * swing : 0.5 + (high - 0.5) * (move === 0 ? swing : 0.5 + 0.5 * Math.sin(beat / 4)); right = move === 1 ? high * (1 - swing) : left;
      leftElbow = rightElbow = 0.15; up = 0.14 * Math.abs(Math.sin(beat / 2)) * (0.6 + joy);
    } else {
      // Referees keep up with the ball.
      const { play } = this.game;
      x = FIELD.x + play.from.at * play.from.way + who.x; z = FIELD.z + who.z;
      const was = this.refs[i] ??= { x, z }, away = Math.hypot(x - was.x, z - was.z), step = Math.min(away, 0.06);
      if (away > 0.05) { was.x += ((x - was.x) / away) * step; was.z += ((z - was.z) / away) * step; face = Math.atan2(x - was.x, z - was.z); stride = t * 9; walking = 0.9; }
      ({ x, z } = was);
      if (play.touchdown && this.game.joy > 0.3) left = right = 3;
    }
    // The band marks time.
    if (who.doing === 'play' || who.doing === 'drum') { stride = beat / 2; walking = 0.35; }
    this.m.compose(this.p.set(x, this.turf + up, z), this.q.setFromAxisAngle(UP, face), this.one);
    squad.set(i, this.m, { stride, walking, left, right, leftElbow, rightElbow });
  }

  private readonly refs: { x: number; z: number }[] = [];
}

const UP = new THREE.Vector3(0, 1, 0), ACROSS = new THREE.Vector3(1, 0, 0);

/** Parts of a person, each joined to the limb it moves with (see `walkCycle`). */
class Figure {
  private readonly parts = new Parts();
  private readonly limbs: { count: number; limb: number }[] = [];

  /** A part in its own colour, or in the person's when it's null. */
  add(shape: THREE.BufferGeometry, colour: string | null, limb: number = LIMB.body, shade = '#ffffff'): this {
    if (colour) this.parts.own(shape, colour); else this.parts.dyed(shape, shade);
    this.limbs.push({ count: (shape.index ?? shape.getAttribute('position')).count, limb });
    return this;
  }

  /** Legs, arms and hands, a side at a time. `apart` is how far out the shoulders are. */
  limbsIn(thigh: string | null, shin: string, sleeve: string | null, forearm: string, shoe: string, apart: number, thick = 1): this {
    for (const side of [1, -1]) {
      const [t, s, a] = side > 0 ? [LIMB.leftThigh, LIMB.leftShin, LIMB.leftArm] : [LIMB.rightThigh, LIMB.rightShin, LIMB.rightArm], x = side * HIP_X, ax = side * apart;
      this.add(tube(0.095 * thick, 0.075 * thick, HIP - KNEE + 0.06, 7, x, (HIP + KNEE) / 2, 0), thigh, t);
      this.add(tube(0.072 * thick, 0.055, KNEE - 0.06, 7, x, KNEE / 2 + 0.05, 0), shin, s).add(box(0.11, 0.09, 0.26, x, 0.045, 0.05), shoe, s);
      this.add(tube(0.075 * thick, 0.06 * thick, 0.33, 7, ax, SHOULDER - 0.15, 0), sleeve, a).add(tube(0.052, 0.045, 0.27, 7, ax, SHOULDER - 0.45, 0), forearm, a).add(new THREE.SphereGeometry(0.06, 7, 5).translate(ax, SHOULDER - 0.62, 0), forearm, a);
    }
    this.apart = apart;
    return this;
  }
  private apart = 0.22;

  done(): THREE.BufferGeometry {
    const shape = this.parts.done(), n = shape.getAttribute('position').count, limb = new Float32Array(n * 4), give = new Float32Array(n * 3);
    let at = 0;
    for (const part of this.limbs) for (let i = 0; i < part.count; i++, at++) {
      const k = part.limb, side = k % 2 ? 1 : -1;
      if (k === LIMB.body) continue;
      limb.set(k > 4 ? [side * this.apart, SHOULDER, 0, k] : k > 2 ? [side * HIP_X, KNEE, 0, k + HIP - KNEE] : [side * HIP_X, HIP, 0, k], at * 4);
      give.set([1, 1, 0], at * 3);
    }
    shape.setAttribute('limb', new THREE.BufferAttribute(limb, 4));
    return shape.setAttribute('give', new THREE.BufferAttribute(give, 3));
  }
}

/** A player's number on their front (0) or back (1). */
const numberPatch = (side: 0 | 1) => new THREE.PlaneGeometry(1.08, 0.27).translate(0, 0, 0.187).rotateY(side * Math.PI).translate(0, 1.16, 0);

/** The Cougar head on both sides of a helmet, towards the back and curved to fit, and a tiny one at the collar. */
function teamLogos(): THREE.BufferGeometry {
  const side = (turn: number) => {
    const patch = logoPatch(0.19, 4, 4), at = patch.getAttribute('position'), r = HELMET.r + 0.006;
    for (let i = 0; i < at.count; i++) { const y = at.getY(i) + 0.045; at.setXYZ(i, at.getX(i), y, Math.sqrt(r * r - at.getX(i) ** 2 - y * y)); }
    return patch.rotateY(turn).translate(0, HELMET.y, HELMET.z);
  };
  return merged([side(Math.PI / 2 + 0.25), side(-Math.PI / 2 - 0.25), logoPatch(0.06).translate(0, 1.345, 0.169)]);
}

/** A footballer in pads and a helmet; the jersey takes their team's colour. */
function playerShape(trousers: string, helmet: string, skin: string, stripe: string): THREE.BufferGeometry {
  const f = new Figure().limbsIn(trousers, CREAM, null, skin, '#2f2a2a', 0.29, 1.15);
  f.add(tube(0.23, 0.17, 0.42, 9, 0, 1.06, 0).scale(1, 1, 0.78), null).add(box(0.62, 0.16, 0.33, 0, 1.32, 0), null, LIMB.body, '#ededed').add(tube(0.18, 0.19, 0.14, 9, 0, 0.84, 0).scale(1, 1, 0.8), trousers);
  f.add(new THREE.SphereGeometry(0.12, 9, 7).translate(0, 1.56, 0.03), skin).add(new THREE.SphereGeometry(HELMET.r, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68).rotateX(-0.45).translate(0, HELMET.y, HELMET.z), helmet);
  f.add(box(0.035, 0.02, 0.26, 0, 1.768, -0.02), stripe);
  for (const y of [1.5, 1.55]) f.add(new THREE.TorusGeometry(0.14, 0.011, 4, 8, Math.PI).rotateX(Math.PI / 2).translate(0, y, 0.05), '#d8d5cc');
  return f.done();
}

function head(f: Figure, skin: string, hair: string): Figure {
  return f.add(tube(0.05, 0.055, 0.1, 7, 0, 1.43, 0), skin).add(new THREE.SphereGeometry(0.135, 10, 8).translate(0, 1.58, 0), skin).add(new THREE.SphereGeometry(0.147, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-0.4).translate(0, 1.595, -0.012), hair)
    .add(new THREE.SphereGeometry(0.018, 6, 4).translate(0.048, 1.59, 0.128), '#2f2a2a').add(new THREE.SphereGeometry(0.018, 6, 4).translate(-0.048, 1.59, 0.128), '#2f2a2a');
}

function refereeShape(): THREE.BufferGeometry {
  const f = head(new Figure().limbsIn('#2f2a2a', '#2f2a2a', '#f4f1e8', SKIN[2], '#2f2a2a', 0.23), SKIN[2], '#5a4636');
  for (let i = 0; i < 8; i++) f.add(new THREE.CylinderGeometry(0.2, 0.17, 0.56, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4).translate(0, 1.11, 0), i % 2 ? '#2f2a2a' : '#f4f1e8');
  return f.add(tube(0.15, 0.16, 0.08, 10, 0, 1.68, 0), '#2f2a2a').add(box(0.18, 0.02, 0.12, 0, 1.65, 0.17), '#2f2a2a').done();
}

/** Lays a panel on the left (1) or right (-1) of someone's chest, turned to follow it round. */
const onChest = (panel: THREE.BufferGeometry, side: 1 | -1) => panel.rotateY(side * 0.38).translate(side * 0.08, 0, 0.13);

/** One of the marching band, dressed as in WSU's photos: black with a crimson and gray front, a tall hat with a gray plume, and a silver horn. */
function bandShape(instrument: 'horn' | 'drum' | 'tuba' | 'none'): THREE.BufferGeometry {
  const black = '#2c2d31', silver = '#d5d8dc', f = head(new Figure().limbsIn(black, black, black, black, black, 0.23), SKIN[instrument === 'drum' ? 0 : 1], '#5a3b26');
  f.add(tube(0.2, 0.17, 0.56, 9, 0, 1.11, 0).scale(1, 1, 0.75), black);
  // Crimson over the left of the chest, gray below the right, and white slashes.
  f.add(onChest(box(0.17, 0.34, 0.02, 0, 1.2, 0), 1), null).add(onChest(box(0.17, 0.2, 0.02, 0, 1.04, 0), -1), GRAY[0]);
  for (const y of [1.2, 1.29]) f.add(onChest(box(0.15, 0.03, 0.02, 0, 0, 0).rotateZ(-0.35).translate(0, y, 0), -1), CREAM);
  f.add(tube(0.15, 0.13, 0.22, 10, 0, 1.77, 0), GRAY[0]).add(box(0.12, 0.14, 0.02, 0.04, 1.79, 0.145), null).add(box(0.2, 0.02, 0.1, 0, 1.67, 0.15), black);
  for (const [y, r] of [[1.94, 0.085], [2.05, 0.1], [2.15, 0.07]]) f.add(new THREE.IcosahedronGeometry(r, 0).translate(0, y, 0.05), GRAY[1]);
  if (instrument === 'horn') f.add(tube(0.018, 0.018, 0.42, 6, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 1.53, 0.36), silver).add(new THREE.CylinderGeometry(0.02, 0.095, 0.16, 9, 1, true).rotateX(-Math.PI / 2).translate(0, 1.53, 0.64), silver).add(box(0.05, 0.12, 0.14, 0, 1.49, 0.36), silver);
  if (instrument === 'drum') f.add(tube(0.2, 0.2, 0.24, 12, 0, 0.98, 0.36), CRIMSON[0]).add(tube(0.205, 0.205, 0.03, 12, 0, 1.1, 0.36), CREAM).add(tube(0.205, 0.205, 0.03, 12, 0, 0.86, 0.36), CREAM);
  if (instrument === 'tuba') f.add(new THREE.TorusGeometry(0.34, 0.055, 6, 14).rotateY(0.5).translate(0.06, 1.16, 0.02), silver).add(tube(0.05, 0.06, 0.5, 8, -0.2, 1.7, -0.12), silver).add(new THREE.CylinderGeometry(0.06, 0.3, 0.26, 12, 1, true).rotateX(-1.2).translate(-0.2, 2.02, 0.02), CREAM);
  return f.done();
}

function cheerleaderShape(): THREE.BufferGeometry {
  const f = head(new Figure().limbsIn(SKIN[1], CREAM, null, SKIN[1], CREAM, 0.2, 0.85), SKIN[1], '#6b3f22');
  f.add(tube(0.17, 0.14, 0.46, 9, 0, 1.17, 0).scale(1, 1, 0.75), null).add(tube(0.15, 0.27, 0.3, 12, 0, 0.82, 0), null, LIMB.body, '#ededed').add(tube(0.262, 0.277, 0.04, 12, 0, 0.69, 0), CREAM);
  f.add(new THREE.SphereGeometry(0.075, 7, 5).scale(1, 1.7, 1).translate(0, 1.58, -0.18), '#6b3f22').add(box(0.13, 0.05, 0.04, 0, 1.69, -0.13), CRIMSON[0]);
  for (const side of [1, -1]) f.add(new THREE.IcosahedronGeometry(0.16, 1).translate(side * 0.2, SHOULDER - 0.66, 0), side > 0 ? CRIMSON[2] : GRAY[1], side > 0 ? LIMB.leftArm : LIMB.rightArm);
  return f.done();
}
