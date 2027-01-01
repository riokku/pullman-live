import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Boss, FLOP, PALOUSE, SNEEZE, STOMP } from './boss';
import type { Ground } from './effects';
import { RipplePicture } from './harvestEffects';
import { clamp, smooth } from './poses';
import { painted } from './props';
import { tuftShape } from './standingWheat';

const { sin, cos, PI, abs, exp } = Math;

/** How he's holding himself: everything eases from one to the next. Angles in radians, and `squash` is how much shorter (and wider) he is than usual. */
interface Hold { squash: number; lean: number; roll: number; armL: number; armR: number; out: number; legL: number; legR: number; mouth: number; lids: number; brow: number; low: number }
const EASY: Hold = { squash: 0, lean: 0, roll: 0, armL: 0, armR: 0, out: 0.35, legL: 0, legR: 0, mouth: 0.15, lids: 0.36, brow: 0, low: 0 };

/** Old Palouse, drawn: a hill striped with crops, with wheat for hair, a barn for a hat and boots of good brown earth. */
export class BossPicture {
  readonly group = new THREE.Group();
  /** Counts down from 1 after he's hit. */
  flash = 0;
  private readonly him = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly legs: THREE.Group[] = [];
  private readonly brows: THREE.Object3D[] = [];
  private readonly lids: THREE.Object3D[] = [];
  private readonly mouth: THREE.Mesh;
  private readonly barn: THREE.Object3D;
  private readonly rings: RipplePicture[];
  private readonly paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly straw = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private hold: Hold = { ...EASY };

  constructor(private readonly ground: Ground, phone: boolean, random: () => number) {
    this.group.name = 'fight-boss';
    const mesh = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const m = new THREE.Mesh(shape, this.paint); to.add(m); return m; };
    mesh(hillShape(), this.body);
    // Hair: wheat all over the top and down his back, but not in his eyes.
    const many = phone ? 46 : 84, hair = new THREE.InstancedMesh(tuftShape(random), this.straw, many), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), size = new THREE.Vector3(), twist = new THREE.Quaternion();
    for (let i = 0; i < many;) {
      const a = random() * PI * 2, high = 0.42 + random() * 0.56, p = onHill(a, high);
      if (cos(a) > 0.2 && high < 0.83) continue;
      n.set(sin(a) * (1 - high) * 1.1, 1, cos(a) * (1 - high) * 1.1).normalize();
      q.setFromUnitVectors(up, n).multiply(twist.setFromAxisAngle(up, random() * 7));
      hair.setMatrixAt(i++, m.compose(p.setY(p.y - 0.06), q, size.setScalar(0.42 + random() * 0.2)));
    }
    this.body.add(hair);
    for (const side of [-1, 1]) {
      const at = onHill(side * 0.33, 0.5), eye = new THREE.Group(), lid = new THREE.Group(), brow = new THREE.Group();
      eye.position.copy(at).add(new THREE.Vector3(0, 0, -0.04));
      mesh(together([painted(new THREE.SphereGeometry(0.3, 22, 16).scale(1, 1.12, 0.75), '#fff6df'), painted(new THREE.SphereGeometry(0.14, 16, 12).scale(1, 1.1, 0.5).translate(side * -0.06, 0, 0.18), '#5b3417'), painted(new THREE.SphereGeometry(0.045, 8, 6).translate(side * -0.06 + 0.04, 0.06, 0.26), '#ffffff')]), eye);
      mesh(painted(new THREE.SphereGeometry(0.33, 22, 10, 0, PI * 2, 0, PI / 2).scale(1, 1.1, 0.82), '#b7842f'), lid);
      eye.add(lid);
      brow.position.set(at.x, at.y + 0.42, at.z - 0.02);
      mesh(browShape(random), brow);
      this.body.add(eye, brow);
      this.lids.push(lid); this.brows.push(brow);
      const arm = new THREE.Group(), leg = new THREE.Group();
      arm.position.set(side * 1.5, 1.75, 0.1);
      mesh(armShape(side, random), arm);
      this.body.add(arm); this.arms.push(arm);
      leg.position.set(side * 0.68, 0.85, 0);
      mesh(legShape(side), leg);
      this.him.add(leg); this.legs.push(leg);
    }
    // A round bale for a nose, and a mouth that opens.
    const nose = onHill(0, 0.38);
    mesh(together([painted(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 18).rotateZ(PI / 2), '#eebc4c'), ...[-0.21, 0.21].map((x) => painted(new THREE.TorusGeometry(0.11, 0.025, 6, 16).rotateY(PI / 2).translate(x, 0, 0), '#b97f2b')), ...[-0.08, 0.08].map((x) => painted(new THREE.TorusGeometry(0.202, 0.014, 6, 20).rotateY(PI / 2).translate(x, 0, 0), '#c8412f'))]).translate(nose.x, nose.y, nose.z + 0.1), this.body);
    this.mouth = mesh(together([painted(new THREE.SphereGeometry(0.5, 24, 14).scale(1, 0.62, 0.3), '#4a1c16'), painted(new THREE.SphereGeometry(0.3, 16, 10).scale(1, 0.5, 0.36).translate(0, -0.14, 0.08), '#e0685a'), ...[-0.15, 0.15].map((x) => painted(new RoundedBoxGeometry(0.22, 0.17, 0.1, 2, 0.03).translate(x, 0.22, 0.12), '#fff6df'))]), this.body);
    this.mouth.position.copy(onHill(0, 0.2)).add(new THREE.Vector3(0, 0, -0.05));
    const top = onHill(0.6, 0.97);
    this.barn = mesh(barnShape(), this.body);
    this.barn.position.set(top.x - 0.05, top.y - 0.1, top.z);
    this.him.add(this.body);
    this.him.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.rings = Array.from({ length: 3 }, () => new RipplePicture(ground, STOMP.reach, 0.55, true));
    this.group.add(this.him, ...this.rings.map((r) => r.mesh));
    this.group.traverse((o) => { o.raycast = () => {}; });
    hair.frustumCulled = false;
    this.him.visible = false;
  }

  /** Where his nose is, for what comes out of it. */
  get up(): number { return 1.9; }

  update(boss: Boss | null, time: number, dt: number): void {
    this.rings.forEach((ring, i) => ring.update(boss?.shocks[i] ?? null));
    const f = boss?.foe;
    this.him.visible = !!f && f.hearts > -100;
    if (!boss || !f || !this.him.visible) { this.hold = { ...EASY }; return; }
    const { want, quick } = this.wants(boss, time), ease = 1 - exp(-dt * quick), h = this.hold;
    for (const k of Object.keys(h) as (keyof Hold)[]) h[k] += (want[k] - h[k]) * ease;
    // (His lower foot's on the ground.)
    const c = cos(f.heading) * 0.68, s = -sin(f.heading) * 0.68, y = Math.min(this.ground(f.x + c, f.z + s), this.ground(f.x - c, f.z - s)), wide = 1 + h.squash * 0.55;
    this.him.position.set(f.x, y + f.y - h.low, f.z);
    this.him.rotation.set(0, f.heading, 0);
    this.body.position.y = 0.1 * h.squash;
    this.body.scale.set(wide, 1 - h.squash, wide);
    this.body.rotation.set(h.lean, 0, h.roll);
    const swing = [h.armL, h.armR], step = [h.legL, h.legR];
    for (const [i, side] of [-1, 1].entries()) {
      this.arms[i].rotation.set(-swing[i], 0, side * h.out);
      this.legs[i].rotation.x = step[i] + h.lean * 0.6;
      this.brows[i].rotation.z = side * h.brow;
      this.brows[i].position.y = onHillEye + 0.42 - 0.12 * h.brow;
      // (Every few seconds, a blink.)
      const blink = time % 3.7 < 0.13 ? 1 : 0;
      this.lids[i].rotation.x = -2.1 + 2.35 * clamp(Math.max(h.lids, blink));
    }
    this.mouth.scale.set(1 - 0.25 * h.mouth, 0.16 + h.mouth, 1);
    this.barn.rotation.set(-h.lean * 0.35, 0.5, -h.roll * 0.6 + 0.06 * sin(time * 3));
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const p of [this.paint, this.straw]) p.emissive.setRGB(1, 0.86, 0.5).multiplyScalar(this.flash * 0.6);
  }

  private wants(boss: Boss, time: number): { want: Hold; quick: number } {
    const f = boss.foe!, cross = 0.28 * boss.temper, base: Hold = { ...EASY, brow: cross, lids: 0.4 - 0.08 * boss.temper };
    const breath = 0.018 * sin(time * 2.2);
    switch (f.act) {
      case 'arrive': return { quick: 14, want: { ...base, squash: -0.08, armL: 2.6, armR: 2.6, out: 0.7, legL: -0.5, legR: 0.4, mouth: 0.8, lids: 0 } };
      case 'roar': {
        const landed = 0.32 * exp(-f.t * 7), shout = smooth(0.35, 0.6, f.t) * (1 - smooth(1.35, 1.7, f.t));
        return { quick: 22, want: { ...base, squash: landed - 0.07 * shout, lean: -0.16 * shout, roll: 0.05 * shout * sin(f.t * 42), armL: 0.5 + 0.3 * sin(f.t * 30) * shout, armR: 0.5 - 0.3 * sin(f.t * 30) * shout, out: 0.35 + 1.1 * shout, mouth: 0.15 + shout, lids: 0, brow: 0.45 } };
      }
      case 'walk': {
        const s = sin(f.rolled * 2.6), going = clamp(Math.hypot(f.vx, f.vz));
        return { quick: 12, want: { ...base, squash: breath + 0.035 * abs(s) * going, roll: 0.09 * s * going, lean: 0.06 * going, armL: 0.55 * s * going, armR: -0.55 * s * going, legL: -0.6 * s * going, legR: 0.6 * s * going } };
      }
      case 'windup': {
        const u = clamp(f.t / boss.winds), shiver = 0.025 * sin(f.t * 46) * smooth(0.6, 1, u);
        if (boss.move === 'stomp') return { quick: 12, want: { ...base, roll: -0.24 * smooth(0, 0.5, u) + shiver, lean: -0.08, legR: -1.15 * smooth(0, 0.55, u), armL: 0.3, armR: 1.5 * u, out: 1.15, mouth: 0.5, brow: base.brow + 0.2, lids: 0 } };
        if (boss.move === 'flop') return { quick: 12, want: { ...base, squash: 0.34 * smooth(0, 0.7, u), lean: 0.12, roll: shiver, armL: -1, armR: -1, out: 0.6, mouth: 0.25, lids: 0.05, brow: base.brow + 0.25, low: 0.05 } };
        // Ah… ah…
        const gasp = smooth(0.05, 0.4, u) * 0.55 + smooth(0.55, 0.9, u) * 0.45;
        return { quick: 14, want: { ...base, squash: -0.13 * gasp, lean: -0.3 * gasp, armL: 1.2 * gasp, armR: 1.2 * gasp, out: 0.5, mouth: 0.25 + 0.75 * gasp, lids: 0.35 + 0.65 * gasp, brow: -0.35 } };
      }
      case 'stomp': {
        const last = boss.foe!.t, down = exp(-last * 6), again = last > 0.35 && boss.shocks.length > 0 && last < STOMP.apart ? smooth(0.35, 0.8, last) : 0;
        return { quick: 26, want: { ...base, squash: 0.24 * down, roll: 0.05 * down - 0.1 * again, legR: -0.6 * again, armL: 0.2, armR: 0.2 + 0.8 * again, out: 0.9 * down + 0.4, mouth: 0.6, lids: 0 } };
      }
      case 'flop': { const u = clamp(f.t / FLOP.air); return { quick: 16, want: { ...base, squash: -0.1 * (1 - u), lean: 1.25 * smooth(0.25, 1, u), armL: 2.7, armR: 2.7, out: 0.8, legL: 0.6, legR: 0.6, mouth: 0.9, lids: 0, low: 0.2 * u } }; }
      case 'stuck': {
        const end = smooth(FLOP.stuck - 0.5, FLOP.stuck, f.t), kick = sin(f.t * 13) * (1 - end);
        return { quick: f.t < 0.1 ? 60 : 12, want: { ...base, squash: 0.28 * exp(-f.t * 6), lean: 1.32 * (1 - end), roll: 0.05 * kick, armL: 2.5 + 0.35 * kick, armR: 2.5 - 0.35 * kick, out: 1, legL: 0.9 + 0.5 * kick, legR: 0.9 - 0.5 * kick, mouth: 0.4, lids: 0.75, brow: -0.4, low: 0.25 * (1 - end) } };
      }
      case 'sneeze': { const u = exp(-f.t * 5); return { quick: f.t < SNEEZE.ends * 0.4 ? 40 : 12, want: { ...base, squash: 0.22 * u, lean: 0.5 * u, armL: -0.6 * u, armR: -0.6 * u, out: 0.5, mouth: 0.15 + u, lids: 1 * u, brow: -0.2 } }; }
      case 'beaten': {
        const sway = 1 - smooth(1.1, 1.6, f.t), sit = smooth(1.2, PALOUSE.falls - 0.2, f.t);
        return { quick: 12, want: { ...base, squash: 0.42 * sit, roll: 0.22 * sin(f.t * 6) * sway, lean: -0.12, armL: 0.4 * sin(f.t * 7) * sway, armR: -0.4 * sin(f.t * 7) * sway, out: 0.6, mouth: 0.35, lids: 0.35 + 0.65 * sit, brow: -0.5, low: 0.35 * sit } };
      }
      default: return { quick: 10, want: { ...base, squash: breath } };
    }
  }

  dispose(): void { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.Material[]) m.dispose(); } }); }
}

/** Where his side is, `a` round from the front and `high` from his middle (0) to the top (1): a lopsided dome like the hills he comes from. */
function onHill(a: number, high: number, out = 1): THREE.Vector3 {
  const v = high * PI / 2, flat = cos(v) ** 0.86, up = sin(v);
  const r = flat * (1 + 0.035 * sin(a * 3 + 1) + 0.03 * sin(a * 2)) * out;
  return new THREE.Vector3(sin(a) * r * PALOUSE.r + 0.12 * up, 1.1 + up * (PALOUSE.tall - 1.1), cos(a) * r * PALOUSE.r * 0.92 - 0.1 * up);
}
const onHillEye = onHill(0.33, 0.5).y;

/** Strips of crop round and over him, following the slope the way they're sown on the Palouse: wheat, stubble, green lentils and turned earth. */
function hillShape(): THREE.BufferGeometry {
  const round = 96, rows = 64, crops = ['#e9b949', '#c98f34', '#f2cc66', '#93a944', '#dda63c', '#8a5a34', '#efc255', '#7f9c3f'].map((c) => new THREE.Color(c)), p: number[] = [], colour: number[] = [], index: number[] = [], c = new THREE.Color(), dark = new THREE.Color('#4a3052'), warm = new THREE.Color('#fff0c4');
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= round; k++) {
    const a = (k / round) * PI * 2, t = i / rows, under = t < 0.28, high = under ? 0 : (t - 0.28) / 0.72, at = onHill(a, high);
    if (under) { const u = 1 - t / 0.28; at.set(at.x * cos(u * PI / 2) ** 0.7, 1.1 - 0.62 * sin(u * PI / 2), at.z * cos(u * PI / 2) ** 0.7); }
    p.push(at.x, at.y, at.z);
    // Each strip swoops as it goes round, with a dark furrow at its edge.
    const band = (at.y + 0.2 * sin(a * 2 + 0.6) + 0.1 * sin(a * 5 + 2)) / 0.36 + 20, which = Math.floor(band), edge = band - which;
    c.copy(crops[which % crops.length]).lerp(dark, 0.3 * smooth(0.86, 1, edge) + 0.34 * (1 - smooth(0.45, 1.5, at.y))).lerp(warm, 0.16 * smooth(1.6, 3.2, at.y) + 0.06 * smooth(0.5, 0.15, edge));
    colour.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < rows; i++) for (let k = 0; k < round; k++) { const a = i * (round + 1) + k, b = a + round + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  // (Where the two ends meet, no seam.)
  const n = shape.getAttribute('normal');
  for (let i = 0; i <= rows; i++) { const a = i * (round + 1), b = a + round, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return shape;
}

function together(parts: THREE.BufferGeometry[]): THREE.BufferGeometry { for (const p of parts) p.deleteAttribute('uv'); return mergeGeometries(parts); }

/** A bushy eyebrow of wheat ears. */
function browShape(random: () => number): THREE.BufferGeometry {
  return together(Array.from({ length: 13 }, (_, i) => { const x = (i / 12 - 0.5) * 0.62; return painted(new THREE.SphereGeometry(0.075, 8, 6).scale(0.85, 1.9, 0.9).rotateZ(-x * 1.5 + (random() - 0.5) * 0.4).translate(x, 0.05 - x * x * 0.4, 0.05 + random() * 0.05), i % 2 ? '#a8691f' : '#c98a2c'); }));
}

/** An earthy arm hanging down, with a sheaf of wheat for a hand. */
function armShape(side: number, random: () => number): THREE.BufferGeometry {
  const parts = [painted(new THREE.CapsuleGeometry(0.21, 0.6, 6, 16).translate(side * 0.05, -0.38, 0), '#8a5a34'), painted(new THREE.SphereGeometry(0.27, 16, 12).translate(side * 0.05, -0.92, 0), '#dda63c'), painted(new THREE.TorusGeometry(0.22, 0.05, 8, 18).rotateX(PI / 2).translate(side * 0.05, -0.76, 0), '#c8412f')];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * PI * 2, lean = 0.42 + random() * 0.15; parts.push(painted(new THREE.SphereGeometry(0.075, 8, 6).scale(0.8, 2.3, 0.8).translate(0, -0.34, 0).rotateX(cos(a) * lean).rotateZ(sin(a) * lean).translate(side * 0.05, -0.88, 0), i % 2 ? '#f2c14a' : '#e0a236')); }
  return together(parts);
}

/** A stout leg and a boot of turned earth, with grass round its top. */
function legShape(side: number): THREE.BufferGeometry {
  const parts = [painted(new THREE.CylinderGeometry(0.34, 0.3, 0.6, 18).translate(0, -0.25, 0), '#9a6a3c'), painted(new THREE.SphereGeometry(0.42, 20, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.95, 1.4).translate(side * 0.04, -0.85, 0.16), '#6b4226'), painted(new THREE.CylinderGeometry(0.44, 0.46, 0.09, 20).scale(1, 1, 1.4).translate(side * 0.04, -0.81, 0.16), '#4c2d1c')];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2; parts.push(painted(new THREE.ConeGeometry(0.06, 0.2, 5).rotateX(cos(a) * 0.5).rotateZ(-sin(a) * 0.5).translate(sin(a) * 0.35, -0.46, cos(a) * 0.35), i % 2 ? '#7f9c3f' : '#9ab84c')); }
  return together(parts);
}

/** A little red barn with a white cross on its door, and a pine tree for company. */
function barnShape(): THREE.BufferGeometry {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, turn = 0) => painted(new THREE.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z), colour);
  const gable = new THREE.Shape([[-0.32, 0], [0.32, 0], [0.32, 0.36], [0.2, 0.58], [0, 0.7], [-0.2, 0.58], [-0.32, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)));
  const parts = [painted(new THREE.ExtrudeGeometry(gable, { depth: 0.8, bevelEnabled: false }).translate(0, 0, -0.4), '#c63a28')];
  for (const s of [-1, 1]) { parts.push(box(0.29, 0.05, 0.94, s * 0.28, 0.47, 0, '#6d5a63', s * -1.07), box(0.26, 0.05, 0.94, s * 0.11, 0.665, 0, '#7d6a72', s * -0.54)); }
  parts.push(box(0.3, 0.32, 0.03, 0, 0.17, 0.41, '#a82d1f'), box(0.05, 0.42, 0.04, 0, 0.17, 0.42, '#fff3dc', 0.75), box(0.05, 0.42, 0.04, 0, 0.17, 0.42, '#fff3dc', -0.75), box(0.14, 0.12, 0.03, 0, 0.5, 0.41, '#fff3dc'));
  parts.push(painted(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 8).translate(-0.62, 0.05, -0.1), '#6b4226'), ...[0, 1, 2].map((i) => painted(new THREE.ConeGeometry(0.26 - i * 0.06, 0.34, 10).translate(-0.62, 0.3 + i * 0.2, -0.1), '#4f7a3a')));
  return together(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}
