import * as THREE from 'three';
import type { Ground } from './effects';
import { type Pea, PEA_HIGH, RIPPLE, WHIRL } from './fight';
import { clamp, smooth } from './poses';

/** What Snap, Drift and the Farmer add to the street: peas in the air, a mark where a thistle's coming down, the slam's ripple and the hay whirlwind. */

const { sin, cos, PI } = Math;
const unseen = <T extends THREE.Mesh>(mesh: T): T => { mesh.frustumCulled = mesh.visible = false; mesh.raycast = () => {}; return mesh; };

/** Shiny peas, a little longer the way they're going, each with a patch of shade; golden once batted back. */
export class PeaPicture {
  readonly group = new THREE.Group();
  private readonly peas: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly green = new THREE.Color('#8fd43a');
  private readonly gold = new THREE.Color('#ffc93a');

  constructor(private readonly ground: Ground, shade: THREE.Material) {
    this.peas = unseen(new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 18, 12), new THREE.MeshPhongMaterial({ shininess: 90, specular: '#fffbe0', emissive: '#2c4a08' }), MOST_PEAS));
    this.shades = unseen(new THREE.InstancedMesh(new THREE.PlaneGeometry(0.75, 0.75).rotateX(-PI / 2), shade, MOST_PEAS));
    this.group.add(this.peas, this.shades);
  }

  /** How high a pea flies when it's gone this far: from the mouth, in a flat arc. */
  static height(p: Pea): number { return (p.y ?? PEA_HIGH) + (p.back ? 0 : 0.12 * sin(p.gone * 0.35)); }

  update(peas: readonly Pea[]): void {
    const n = Math.min(peas.length, MOST_PEAS);
    for (let i = 0; i < n; i++) {
      const p = peas[i], y = this.ground(p.x, p.z), fast = p.back ? 1.7 : 1.3;
      this.q.setFromEuler(this.e.set(0, Math.atan2(p.vx, p.vz), 0));
      this.peas.setMatrixAt(i, this.m.compose(this.at.set(p.x, y + PeaPicture.height(p), p.z), this.q, this.size.set(1 / Math.sqrt(fast), 1 / Math.sqrt(fast), fast)));
      this.peas.setColorAt(i, p.back ? this.gold : this.green);
      this.shades.setMatrixAt(i, this.m.makeTranslation(p.x, y + 0.05, p.z));
    }
    this.peas.count = this.shades.count = n;
    this.peas.visible = this.shades.visible = n > 0;
    this.peas.instanceMatrix.needsUpdate = this.shades.instanceMatrix.needsUpdate = true;
    if (this.peas.instanceColor) this.peas.instanceColor.needsUpdate = true;
  }
}
const MOST_PEAS = 40;

const ROUND = 40, ACROSS = 4;
/** Round marks on the street where someone's about to land, filling from the middle. */
export class LandingMarks {
  readonly group = new THREE.Group();
  private readonly marks: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; owner: number }[] = [];

  /** `surface` is the top of whatever stands on the ground there. */
  constructor(private readonly ground: Ground, many: number, private readonly surface: Ground = ground) {
    for (let i = 0; i < many; i++) { const mesh = unseen(new THREE.Mesh(sheet(ACROSS, ROUND), markMaterial())); this.marks.push({ mesh, owner: 0 }); this.group.add(mesh); }
  }

  /** Call every frame, `fill` from 0 to 1; `null` takes it away. */
  set(owner: number, at: { x: number; z: number; r: number; fill: number } | null): void {
    let mark = this.marks.find((m) => m.owner === owner);
    if (!at) { if (mark) { mark.owner = 0; mark.mesh.visible = false; } return; }
    mark ??= this.marks.find((m) => !m.owner);
    if (!mark) return;
    mark.owner = owner;
    mark.mesh.visible = true;
    mark.mesh.material.uniforms.uFill.value = at.fill;
    const p = mark.mesh.geometry.getAttribute('position'), up = this.surface(at.x, at.z) - this.ground(at.x, at.z);
    for (let i = 0; i <= ACROSS; i++) for (let k = 0; k <= ROUND; k++) { const a = (k / ROUND) * PI * 2, r = (i / ACROSS) * at.r, x = at.x + cos(a) * r, z = at.z + sin(a) * r; p.setXYZ(i * (ROUND + 1) + k, x, this.ground(x, z) + up + 0.055, z); }
    p.needsUpdate = true;
  }

  clear(): void { for (const m of this.marks) { m.owner = 0; m.mesh.visible = false; } }
}

/** A flat sheet of `across` by `along` squares; `uv` runs 0 to 1 each way. */
function sheet(across: number, along: number): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry(), uv: number[] = [], index: number[] = [], row = along + 1;
  for (let i = 0; i <= across; i++) for (let k = 0; k <= along; k++) uv.push(i / across, k / along);
  for (let i = 0; i < across; i++) for (let k = 0; k < along; k++) { const a = i * row + k; index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row); }
  shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
}

function markMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uFill: { value: 0 } },
    vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv;
uniform float uFill;
void main() {
  float a = vUv.y * 6.28318, r = vUv.x + 0.02 * sin(a * 7.0) + 0.015 * sin(a * 11.0 + 2.0);
  float inside = smoothstep(1.0, 0.95, r), rim = smoothstep(0.8, 0.87, r), full = smoothstep(uFill + 0.03, uFill - 0.03, r);
  // Thistle spikes pointing in, closing as it comes.
  float spikes = smoothstep(0.0, 0.08, r - 0.35 - 0.5 * abs(fract(vUv.y * 12.0) * 2.0 - 1.0) - 0.15 * (1.0 - uFill));
  vec3 colour = mix(vec3(1.0, 0.78, 0.36), vec3(0.98, 0.3, 0.07), full);
  gl_FragColor = vec4(colour, inside * (0.18 + 0.32 * full + 0.42 * rim + 0.2 * spikes) * smoothstep(0.0, 0.15, uFill));
  #include <colorspace_fragment>
}`,
  });
}

const SIDES = 72, ROWS = 8, WIDE = 1.5, TALL = 0.42;
/** The street itself, humping up as the slam's ripple runs out from under the hammer. */
export class RipplePicture {
  readonly mesh = unseen(new THREE.Mesh(sheet(ROWS, SIDES), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));

  /** `reach` is how far it goes, `tall` how high, and `warns` paints it the orange of everything that's coming for you. */
  constructor(private readonly ground: Ground, private readonly reach: number = RIPPLE.reach, private readonly tall: number = TALL, private readonly warns = false) {
    this.mesh.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (SIDES + 1) * 3), 3));
    this.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((ROWS + 1) * (SIDES + 1) * 4), 4));
  }

  update(w: { x: number; z: number; r: number } | null): void {
    this.mesh.visible = !!w;
    if (!w) return;
    const shape = this.mesh.geometry, p = shape.getAttribute('position'), n = shape.getAttribute('normal'), c = shape.getAttribute('color'), left = 1 - smooth(this.warns ? 0.85 : 0.6, 1, w.r / this.reach), tall = this.tall * left * smooth(0, 1.2, w.r);
    for (let i = 0; i <= ROWS; i++) {
      const u = i / ROWS, hump = sin(u * PI), up = hump * hump * tall, lean = (-2 * sin(u * PI) * cos(u * PI) * PI * tall) / WIDE;
      for (let k = 0; k <= SIDES; k++) {
        const a = (k / SIDES) * PI * 2, ragged = 1 + 0.12 * sin(a * 9 + 1) + 0.08 * sin(a * 17), r = Math.max(0.05, w.r - WIDE * (1 - u)), x = w.x + cos(a) * r, z = w.z + sin(a) * r, j = i * (SIDES + 1) + k, long = Math.hypot(1, lean);
        p.setXYZ(j, x, this.ground(x, z) + 0.05 + up * ragged, z);
        n.setXYZ(j, (cos(a) * lean) / long, 1 / long, (sin(a) * lean) / long);
        // Asphalt, warm with dust where it's cracked along the top.
        const crack = hump ** 4 * (0.55 + 0.45 * sin(a * 23 + sin(a * 7) * 3));
        if (this.warns) c.setXYZW(j, 0.95 + 0.4 * crack, 0.3 + 0.55 * crack, 0.05 + 0.2 * crack, clamp(hump * 2.4) * left);
        else c.setXYZW(j, 0.13 + 0.75 * crack, 0.12 + 0.5 * crack, 0.13 + 0.2 * crack, clamp(hump * 2.2) * left);
      }
    }
    p.needsUpdate = n.needsUpdate = c.needsUpdate = true;
  }
}

const STRAWS = 150, STRAWS_ON_PHONES = 80, TWISTER_TALL = 4.2;
/** A twister of golden hay: streaked funnels turning inside each other, with loose straws and chaff going round. */
export class WhirlPicture {
  readonly group = new THREE.Group();
  private readonly funnels: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
  private readonly straws: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();

  constructor(private readonly ground: Ground, phone: boolean, random: () => number) {
    this.funnels = [0.72, 1].map((wide, i) => {
      const points = Array.from({ length: 13 }, (_, k) => { const u = k / 12; return new THREE.Vector2(wide * WhirlPicture.wide(u), u * TWISTER_TALL); });
      const mesh = unseen(new THREE.Mesh(new THREE.LatheGeometry(points, 40), funnelMaterial(i)));
      mesh.renderOrder = 3 + i;
      return mesh;
    });
    this.straws = unseen(new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 0.34), new THREE.MeshLambertMaterial({ emissive: '#5a3c08' }), phone ? STRAWS_ON_PHONES : STRAWS));
    const golds = ['#f2c14a', '#ffe08a', '#d99a2b', '#c98a22', '#fff0b8'].map((h) => new THREE.Color(h));
    for (let i = 0; i < this.straws.count; i++) this.straws.setColorAt(i, golds[Math.floor(random() * golds.length)]);
    this.group.add(...this.funnels, this.straws);
  }

  /** How wide it is, `u` of the way up. */
  static wide(u: number): number { return 0.42 + 0.35 * sin(u * 2.6) + 1.05 * u ** 2.2; }

  update(w: { x: number; z: number; t: number } | null): void {
    for (const f of this.funnels) f.visible = !!w;
    this.straws.visible = !!w;
    if (!w) return;
    const grown = smooth(0, 0.35, w.t), end = smooth(WHIRL.lasts - 0.12, WHIRL.lasts, w.t), y = this.ground(w.x, w.z), wide = grown * (1 + 0.5 * end);
    this.group.position.set(w.x, y, w.z);
    for (const [i, f] of this.funnels.entries()) {
      f.scale.set(wide, grown, wide);
      f.position.set(0.12 * sin(w.t * 6 + i), 0, 0.12 * cos(w.t * 5 + i));
      f.material.uniforms.uTime.value = w.t;
      f.material.uniforms.uFade.value = grown * (1 - end);
    }
    for (let i = 0; i < this.straws.count; i++) {
      const own = (i * 0.618034) % 1, u = (own + w.t * (0.35 + 0.3 * ((i * 0.37) % 1))) % 1, a = i * 2.4 + w.t * (11 - 5 * u), r = (WhirlPicture.wide(u) + 0.35 * ((i * 0.73) % 1)) * wide, s = (1 - smooth(0.85, 1, u)) * smooth(0, 0.06, u) * (0.6 + 0.7 * ((i * 0.53) % 1)) * grown;
      this.q.setFromEuler(this.e.set(0.3 * sin(i), -a + 0.25 * sin(i * 3), 0.4 * cos(i * 2)));
      this.straws.setMatrixAt(i, this.m.compose(this.at.set(cos(a) * r, 0.08 + u * TWISTER_TALL * grown, sin(a) * r), this.q, this.size.set(s, s, s)));
    }
    this.straws.instanceMatrix.needsUpdate = true;
  }
}

function funnelMaterial(which: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uWhich: { value: which } },
    vertexShader: `varying vec2 vUv;
varying float vFace;
uniform float uTime;
void main() {
  vUv = uv;
  // It leans and wriggles as it turns, more towards the top, and bulges in rings.
  float up = uv.y;
  vec3 spot = position;
  spot.xz *= 1.0 + 0.09 * sin(up * 16.0 - uTime * 9.0);
  spot.xz += up * vec2(0.42 * sin(uTime * 3.4 + up * 4.5), 0.42 * cos(uTime * 2.9 + up * 4.0));
  vec4 at = modelViewMatrix * vec4(spot, 1.0);
  vFace = abs(dot(normalize(normalMatrix * normal), normalize(at.xyz)));
  gl_Position = projectionMatrix * at;
}`,
    fragmentShader: `varying vec2 vUv;
varying float vFace;
uniform float uTime, uFade, uWhich;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p, float round) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 b = vec2(mod(i.x + 1.0, round), i.y); i.x = mod(i.x, round); return mix(mix(hash(i), hash(b), f.x), mix(hash(i + vec2(0, 1)), hash(b + vec2(0, 1)), f.x), f.y); }
void main() {
  // Brushed streaks, winding up and round.
  float turn = vUv.x + vUv.y * 0.9 + uTime * (1.6 - 0.5 * uWhich);
  float broad = noise(vec2(turn * 5.0, vUv.y * 9.0 - uTime * 2.0 + uWhich * 7.0), 5.0), fine = noise(vec2(turn * 9.0, vUv.y * 34.0 - uTime * 3.0), 9.0);
  float mixed = broad * 0.65 + fine * 0.45, streak = smoothstep(0.42, 0.66, mixed);
  // Painted in three flat-ish golds, darkest where it curves away.
  vec3 colour = mix(vec3(0.42, 0.19, 0.02), vec3(0.86, 0.47, 0.06), smoothstep(0.25, 0.5, mixed));
  colour = mix(colour, vec3(1.0, 0.78, 0.3), smoothstep(0.55, 0.72, mixed)) * (0.7 + 0.4 * smoothstep(0.1, 0.8, vFace));
  float edge = smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
  gl_FragColor = vec4(colour, uFade * edge * (0.2 + 0.68 * streak) * smoothstep(0.0, 0.25, vFace));
  #include <colorspace_fragment>
}`,
  });
}
