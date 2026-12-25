import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ground } from './effects';
import { type Kitchen, KITCHEN } from './fight';
import { clamp, mix, smooth } from './poses';
import { glowPicture, paint, Sparks, StreetLight, twinklePicture } from './sparks';

const { sin, cos, PI } = Math;
/** How far round the Cook they circle, how high, how fast, and how big they've grown. */
const RING = { r: 1.25, up: 1.95, turn: 2.6, size: 1.25 } as const;
/** How long the circle on the street stays lit (seconds). */
const LIT = 1.8;
/** Each utensil's own colour of light. */
const TINTS = ['#3fb4ff', '#a35cff', '#ffb42e', '#2ee0a4', '#ff5ca6', '#5a86ff'].map((c) => new THREE.Color(c));

/** The Cook's flying kitchen: a glowing circle of forks and spoons, and six giant utensils rising out of it, circling, then swooping off one by one. */
export class KitchenPicture {
  readonly group = new THREE.Group();
  private readonly utensils: THREE.Mesh[];
  private readonly glows: THREE.Sprite[];
  private readonly rune: StreetLight;
  private readonly trail: Sparks;
  private readonly twinkles: Sparks;
  /** Where each was a moment ago, where it set off from, and whether it's landed. */
  private readonly last = TINTS.map(() => new THREE.Vector3());
  private readonly from = TINTS.map(() => new THREE.Vector3());
  private readonly landed = TINTS.map(() => false);
  private readonly spot = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(private readonly ground: Ground, private readonly phone: boolean, private readonly random: () => number) {
    const paintwork = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 110, specular: '#c9d4e6', emissive: '#3c3a4e' }), glow = glowPicture();
    this.utensils = [spoon(), whisk(), pan(), fork(), rollingPin(), turner()].map((shape) => new THREE.Mesh(shape, paintwork));
    this.glows = TINTS.map((tint) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }));
      sprite.scale.setScalar(1.25);
      sprite.renderOrder = 5;
      return sprite;
    });
    this.rune = new StreetLight(runePicture(), '#7683ff', ground);
    this.trail = new Sparks(glow, phone ? 220 : 500, random, THREE.NormalBlending);
    this.twinkles = new Sparks(twinklePicture(), phone ? 130 : 260, random);
    this.group.add(...this.utensils, ...this.glows, this.rune.mesh, this.trail.mesh, this.twinkles.mesh);
    for (const o of [...this.utensils, ...this.glows]) { o.visible = false; o.raycast = () => {}; }
  }

  /** `at` is where the Cook is. */
  update(dt: number, k: Kitchen | null, at: { x: number; z: number }): void {
    if (k) {
      this.light(dt, k, at);
      for (let i = 0; i < KITCHEN.count; i++) this.fly(dt, k, i, at);
    } else { this.rune.hide(); for (const o of [...this.utensils, ...this.glows]) o.visible = false; }
    this.trail.update(dt);
    this.twinkles.update(dt);
  }

  private light(dt: number, k: Kitchen, at: { x: number; z: number }): void {
    this.rune.show(at.x, at.z, 1.9 * smooth(0, 0.3, k.t), k.t * 0.9, 0.85 * smooth(0, 0.22, k.t) * (1 - smooth(LIT - 0.4, LIT, k.t)));
    if (k.t > LIT - 0.4) return;
    for (let n = dt * (this.phone ? 55 : 110); n > this.random(); n--) {
      const a = this.random() * 2 * PI, x = at.x + cos(a) * 1.7, z = at.z + sin(a) * 1.7;
      this.twinkles.add({ x, y: this.ground(x, z) + 0.1, z, vy: 1.2 + 1.4 * this.random(), life: 0.8, size: 0.12 + 0.14 * this.random(), colour: MIST, fades: VIOLET, turn: 3 });
    }
  }

  private fly(dt: number, k: Kitchen, i: number, at: { x: number; z: number }): void {
    const thing = this.utensils[i], glow = this.glows[i], { spot, to, way } = this, served = k.served[i], last = this.last[i], from = this.from[i];
    const rise = smooth(0.05 + i * 0.035, 0.42 + i * 0.035, k.t), bow = served ? 0 : clamp((k.t - KITCHEN.lasts) / KITCHEN.bows), a = (i / KITCHEN.count) * 2 * PI + k.t * RING.turn;
    let size = rise * (1 - smooth(0.4, 1, bow));
    spot.set(at.x + cos(a) * RING.r, this.ground(at.x, at.z) + mix(-0.4, RING.up, rise) + 0.12 * sin(k.t * 5 + i) + 2 * bow, at.z + sin(a) * RING.r);
    if (!served) {
      thing.rotation.set(0.15 * sin(k.t * 4 + i), -a, 0.25 * sin(k.t * 3 + i));
      from.copy(spot);
      this.landed[i] = false;
    } else {
      const u = clamp(served.t / KITCHEN.flies), w = u * u * (1.6 - 0.6 * u), after = clamp((served.t - KITCHEN.flies) / KITCHEN.bows);
      to.set(served.x, this.ground(served.x, served.z) + served.y + 0.8, served.z);
      way.subVectors(to, from).setY(0).normalize();
      // Off in an arc, swooping out to one side and in again; then up and away.
      const swoop = sin(w * PI) * (i % 2 ? 1.2 : -1.2);
      spot.lerpVectors(from, to, w);
      spot.x += way.z * swoop - way.x * after * 1.5; spot.z += -way.x * swoop - way.z * after * 1.5;
      spot.y += sin(w * PI) * 0.9 + 3.2 * after - 1.2 * after * after;
      size = 1 - smooth(0.55, 1, after);
      if (u >= 1 && !this.landed[i]) { this.landed[i] = true; this.sparkle(to, TINTS[i]); }
      way.subVectors(spot, last);
      if (way.lengthSq() > 1e-5) thing.quaternion.setFromUnitVectors(this.up, way.normalize());
      if (after > 0) thing.rotateX(served.t * 22);
      if (size > 0.05 && dt > 0) for (let n = Math.min(8, Math.ceil(dt * (this.phone ? 120 : 240))), j = 0; j < n; j++) {
        way.lerpVectors(spot, last, j / n);
        this.trail.add({ x: way.x, y: way.y, z: way.z, life: 0.34, size: this.phone ? 0.5 : 0.42, colour: TINTS[i], alpha: 0.42 });
      }
    }
    thing.visible = glow.visible = size > 0.02;
    thing.scale.setScalar(RING.size * size + 0.001);
    thing.position.copy(spot);
    glow.position.copy(spot);
    last.copy(spot);
  }

  private sparkle(at: THREE.Vector3, colour: THREE.Color): void {
    const r = this.random;
    for (let n = this.phone ? 7 : 12; n > 0; n--) this.twinkles.add({ x: at.x, y: at.y, z: at.z, vx: r() * 8 - 4, vy: r() * 5, vz: r() * 8 - 4, life: 0.6, size: 0.2 + 0.25 * r(), colour, drag: 3, turn: 5 });
  }

  clear(): void { this.trail.clear(); this.twinkles.clear(); this.update(0, null, { x: 0, z: 0 }); }
}
const MIST = new THREE.Color('#bcc8ff'), VIOLET = new THREE.Color('#8a72ff');

/* the utensils, each about a metre long, working end up */

const STEEL = '#dfe7f2', WOOD = '#c8813c', RED = '#d8402c', BRASS = '#ffc54a';
interface Place { x?: number; y?: number; z?: number; turnX?: number; turnY?: number; turnZ?: number; size?: [number, number, number] }
/** One coloured piece of a utensil, sized, then turned, then put in its place. */
function piece(shape: THREE.BufferGeometry, colour: string, { x = 0, y = 0, z = 0, turnX = 0, turnY = 0, turnZ = 0, size = [1, 1, 1] }: Place = {}): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = shape.getAttribute('position').count;
  shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return shape.scale(...size).rotateX(turnX).rotateY(turnY).rotateZ(turnZ).translate(x, y, z);
}
const handle = (thick: number, long: number, colour: string, y: number) => piece(new THREE.CapsuleGeometry(thick, long, 4, 10), colour, { y });

const spoon = () => mergeGeometries([handle(0.035, 0.72, STEEL, -0.2), piece(new THREE.SphereGeometry(0.17, 20, 14), STEEL, { y: 0.34, size: [0.85, 1.2, 0.35] })]);
const fork = () => mergeGeometries([handle(0.035, 0.68, STEEL, -0.24), piece(new THREE.CapsuleGeometry(0.075, 0.12, 4, 12), STEEL, { y: 0.17, turnZ: PI / 2 }), ...[-0.12, -0.04, 0.04, 0.12].map((x) => piece(new THREE.CapsuleGeometry(0.02, 0.24, 4, 8), STEEL, { x, y: 0.36 }))]);
const whisk = () => mergeGeometries([handle(0.055, 0.36, RED, -0.3), ...[0, 1, 2, 3].map((i) => piece(new THREE.TorusGeometry(0.17, 0.012, 6, 30), STEEL, { y: 0.16, size: [1, 1.6, 1], turnY: (i * PI) / 4 }))]);
const rollingPin = () => mergeGeometries([piece(new THREE.CylinderGeometry(0.12, 0.12, 0.62, 20), WOOD), handle(0.045, 0.14, RED, -0.42), handle(0.045, 0.14, RED, 0.42)]);
const turner = () => mergeGeometries([handle(0.035, 0.66, WOOD, -0.24), piece(new THREE.BoxGeometry(0.28, 0.36, 0.03), STEEL, { y: 0.3 }), ...[-0.07, 0, 0.07].map((x) => piece(new THREE.BoxGeometry(0.03, 0.22, 0.034), '#4d5766', { x, y: 0.3 }))]);
const pan = () => mergeGeometries([handle(0.045, 0.42, WOOD, -0.34), piece(new THREE.CylinderGeometry(0.27, 0.22, 0.09, 28), BRASS, { y: 0.14, turnX: PI / 2 }), piece(new THREE.CylinderGeometry(0.235, 0.2, 0.02, 28), '#7a4a1c', { y: 0.14, z: 0.045, turnX: PI / 2 })]);

/** The circle on the street: rings, a star, and forks and spoons by turns round the rim like the hours of a clock. */
const runePicture = () => paint(512, (pen, s) => {
  pen.translate(s / 2, s / 2);
  for (const [r, wide] of [[0.47, 9], [0.36, 9], [0.2, 4]]) { pen.lineWidth = wide; pen.beginPath(); pen.arc(0, 0, s * r, 0, 2 * PI); pen.stroke(); }
  for (let i = 0; i < 12; i++) {
    pen.save();
    pen.rotate((i * PI) / 6);
    pen.translate(0, -s * 0.415);
    if (i % 2) { pen.beginPath(); pen.ellipse(0, -4, 7, 11, 0, 0, 2 * PI); pen.fill(); pen.fillRect(-2.5, 4, 5, 18); } else { pen.fillRect(-2.5, -2, 5, 24); for (const x of [-7, 0, 7]) pen.fillRect(x - 1.5, -16, 3, 16); pen.fillRect(-8.5, -3, 17, 4); }
    pen.restore();
  }
  pen.lineWidth = 5;
  for (const turn of [0, PI / 3]) { pen.beginPath(); for (let i = 0; i < 3; i++) { const a = turn + (i * 2 * PI) / 3; pen.lineTo(sin(a) * s * 0.35, cos(a) * s * 0.35); } pen.closePath(); pen.stroke(); }
});
