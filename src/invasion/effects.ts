import * as THREE from 'three';
import { MOST_PUFFS, Puffs } from '../drive/puffs';
import { clamp, smooth } from './poses';

/** How high the street is at a spot. */
export type Ground = (x: number, z: number) => number;

/** What flies out when something's hit: how big, how stretched, its colours, and whether it drifts like fluff. */
interface Bit { size: number; tall: number; wide: number; colours: THREE.Color[]; float?: boolean }
const colours = (...hex: string[]) => hex.map((h) => new THREE.Color(h));
const BITS = {
  lentil: { size: 0.075, tall: 0.42, wide: 1, colours: colours('#a3a044', '#d8a044', '#7c7a2e', '#c6b85a', '#e08a4a') },
  husk: { size: 0.045, tall: 0.35, wide: 1.3, colours: colours('#d8a044', '#a3a044', '#ffe9b0') },
  straw: { size: 0.022, tall: 5, wide: 1, colours: colours('#f2c14a', '#ffe08a', '#d99a2b'), float: true },
  leaf: { size: 0.05, tall: 0.22, wide: 2.2, colours: colours('#6fae3a', '#9cc850', '#4c8f34'), float: true },
  soup: { size: 0.075, tall: 1, wide: 1, colours: colours('#ee7a22', '#f79a3c', '#d9591a') },
  veg: { size: 0.05, tall: 0.6, wide: 1.2, colours: colours('#ff9a24', '#6fae3a', '#8a2a14') },
  petal: { size: 0.055, tall: 0.25, wide: 1.4, colours: colours('#e35fa4', '#ffc4de', '#a56cd6', '#fff0f7'), float: true },
  pea: { size: 0.06, tall: 0.8, wide: 1, colours: colours('#8fd43a', '#c4ec6a', '#5f9e24') },
  thistle: { size: 0.03, tall: 3.4, wide: 1, colours: colours('#c45ad8', '#e79af0', '#8a3fb0', '#f3d9fa'), float: true },
  stone: { size: 0.07, tall: 0.8, wide: 1.2, colours: colours('#5b5a60', '#77747a', '#a8926a') },
  crumb: { size: 0.1, tall: 0.9, wide: 1.1, colours: colours('#ffd257', '#fcc548', '#e0452f', '#ffe79a') },
  star: { size: 0.09, tall: 1, wide: 1, colours: colours('#ffd34d', '#fff0b0') },
} satisfies Record<string, Bit>;
export type BitKind = keyof typeof BITS;

interface Flying { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; spin: number; age: number; life: number; bit: Bit }
const MOST_BITS = 900;
const STAR_LIFE = 0.2, RING_LIFE = 0.42;
const RING_SIDES = 48;
/** The swoosh behind the ladle: how many moments it's drawn through, and how long it lingers (seconds). */
const TRAIL = 72, LINGERS = 0.15;
const LANE_STEPS = 48;

/** Everything that flies, flashes and swooshes in a fight. */
export class FightEffects {
  readonly group = new THREE.Group();
  readonly puffs = new Puffs();
  private readonly bits: THREE.InstancedMesh;
  private readonly flying: Flying[] = [];
  private readonly stars: { sprite: THREE.Sprite; age: number; size: number }[] = [];
  private readonly rings: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number; x: number; z: number; size: number; up: number }[] = [];
  private readonly lanes: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; owner: number }[] = [];
  /** Behind the ladle, and behind the flying lid. */
  readonly swoosh = new Swoosh([1, 0.66, 0.24], [0.9, 0.2, 0.03]);
  readonly whirl = new Swoosh([0.42, 0.58, 0.72], [0.2, 0.32, 0.45], 0.16);
  private time = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();

  /** `surface` is the top of whatever stands on the ground there. */
  constructor(private readonly ground: Ground, private readonly random: () => number, private readonly surface: Ground = ground) {
    this.group.name = 'fight-effects';
    this.bits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial(), MOST_BITS);
    this.bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST_BITS * 3), 3);
    this.bits.frustumCulled = false;
    this.bits.count = 0;
    const picture = starPicture();
    for (let i = 0; i < 12; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture, transparent: true, depthTest: false }));
      sprite.renderOrder = 5;
      sprite.visible = false;
      this.stars.push({ sprite, age: 9, size: 1 });
    }
    for (let i = 0; i < 8; i++) {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RING_SIDES + 1) * 6), 3));
      shape.setIndex(strip(RING_SIDES + 1));
      const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#ffc774', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      mesh.frustumCulled = mesh.visible = false;
      this.rings.push({ mesh, age: 9, x: 0, z: 0, size: 1, up: 0 });
    }
    for (let i = 0; i < 7; i++) {
      const shape = new THREE.BufferGeometry(), uv = new Float32Array((LANE_STEPS + 1) * 4);
      for (let k = 0; k <= LANE_STEPS; k++) uv.set([0, k / LANE_STEPS, 1, k / LANE_STEPS], k * 4);
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LANE_STEPS + 1) * 6), 3));
      shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      shape.setIndex(strip(LANE_STEPS + 1));
      const mesh = new THREE.Mesh(shape, laneMaterial());
      mesh.frustumCulled = mesh.visible = false;
      this.lanes.push({ mesh, owner: 0 });
    }
    this.group.add(this.bits, this.puffs.mesh, this.swoosh.mesh, this.whirl.mesh, ...this.stars.map((s) => s.sprite), ...this.rings.map((r) => r.mesh), ...this.lanes.map((l) => l.mesh));
    this.group.traverse((o) => { o.raycast = () => {}; });
  }

  /** Throws `count` bits out from a spot, carried along with `vx`, `vz`. */
  spray(kind: BitKind, x: number, y: number, z: number, count: number, speed: number, vx = 0, vz = 0): void {
    const bit: Bit = BITS[kind], r = this.random;
    for (let i = 0; i < count; i++) {
      if (this.flying.length >= MOST_BITS) this.flying.shift();
      const a = r() * Math.PI * 2, up = 0.15 + r() * 1.15, v = speed * (0.35 + 0.8 * r());
      this.flying.push({ x, y, z, vx: Math.cos(a) * Math.cos(up) * v + vx * (0.2 + 0.4 * r()), vy: Math.sin(up) * v * 1.15, vz: Math.sin(a) * Math.cos(up) * v + vz * (0.2 + 0.4 * r()), size: bit.size * (0.65 + 0.7 * r()), spin: r() * 6, age: 0, life: 0.8 + r() * 0.8, bit });
    }
  }

  /** A ring of dust rolling out. */
  dust(x: number, z: number, size: number, count = 10, colour: THREE.ColorRepresentation = '#fbefd6'): void {
    const y = this.surface(x, z);
    for (let i = 0; i < Math.min(count, MOST_PUFFS / 4); i++) {
      const a = (i / count) * Math.PI * 2 + this.random(), v = size * (2.2 + 1.6 * this.random());
      this.puffs.add({ x: x + Math.cos(a) * size * 0.2, y: y + 0.12, z: z + Math.sin(a) * size * 0.2, vx: Math.cos(a) * v, vy: 0.5 + this.random() * 0.7, vz: Math.sin(a) * v, size: size * (0.2 + 0.24 * this.random()), life: 0.35 + 0.3 * this.random(), colour });
    }
  }

  /** A comic-strip star where a blow lands. */
  star(x: number, y: number, z: number, size: number): void {
    const s = this.stars.reduce((a, b) => (b.age > a.age ? b : a));
    s.age = 0; s.size = size;
    s.sprite.position.set(x, y, z);
    s.sprite.material.rotation = this.random() * 6;
  }

  /** A pale ring racing out along the street. */
  ring(x: number, z: number, size: number): void {
    const r = this.rings.reduce((a, b) => (b.age > a.age ? b : a));
    Object.assign(r, { age: 0, x, z, size, up: this.surface(x, z) - this.ground(x, z) });
  }

  /** Marks where a Roly's about to roll, or a Snap to spit (`spread`: how much wider for each metre), filling up as it gets ready (`fill` 0 to 1). Call every frame; `null` takes it away. */
  lane(owner: number, mark: { x: number; z: number; heading: number; length: number; fill: number; spread?: number; /** Half its width, where it isn't the usual. */ half?: number } | null): void {
    let lane = this.lanes.find((l) => l.owner === owner);
    if (!mark) { if (lane) { lane.owner = 0; lane.mesh.visible = false; } return; }
    lane ??= this.lanes.find((l) => !l.owner);
    if (!lane) return;
    lane.owner = owner;
    lane.mesh.visible = true;
    lane.mesh.material.uniforms.uFill.value = mark.fill;
    const p = lane.mesh.geometry.getAttribute('position'), dx = Math.sin(mark.heading), dz = Math.cos(mark.heading);
    for (let k = 0; k <= LANE_STEPS; k++) for (const side of [0, 1]) {
      const d = (k / LANE_STEPS) * mark.length, half = mark.spread ? 0.3 + d * mark.spread : mark.half ?? 0.62, w = side ? half : -half, x = mark.x + dx * d + dz * w, z = mark.z + dz * d - dx * w;
      p.setXYZ(k * 2 + side, x, this.ground(x, z) + (mark.half ? 0.14 : 0.05), z);
    }
    p.needsUpdate = true;
  }

  update(dt: number, time: number): void {
    this.time = time;
    this.puffs.update(dt);
    this.moveBits(dt);
    for (const s of this.stars) {
      s.age += dt;
      const u = s.age / STAR_LIFE;
      s.sprite.visible = u < 1;
      if (u >= 1) continue;
      const k = s.size * (0.55 + 0.6 * (1 - (1 - u) ** 3));
      s.sprite.scale.set(k, k, 1);
      s.sprite.material.opacity = 1 - smooth(0.5, 1, u);
    }
    for (const r of this.rings) {
      r.age += dt;
      const u = r.age / RING_LIFE;
      r.mesh.visible = u < 1;
      if (u >= 1) continue;
      const out = r.size * (0.25 + 0.75 * (1 - (1 - u) ** 3)), inside = out - r.size * 0.2 * (1 - u) - 0.02, p = r.mesh.geometry.getAttribute('position');
      for (let k = 0; k <= RING_SIDES; k++) for (const [side, far] of [inside, out].entries()) {
        const a = (k / RING_SIDES) * Math.PI * 2, x = r.x + Math.cos(a) * far, z = r.z + Math.sin(a) * far;
        p.setXYZ(k * 2 + side, x, this.ground(x, z) + r.up + 0.09, z);
      }
      p.needsUpdate = true;
      r.mesh.material.opacity = 0.75 * (1 - u) ** 1.2;
    }
    this.swoosh.draw(time);
    this.whirl.draw(time);
  }

  private moveBits(dt: number): void {
    let n = 0;
    for (let i = this.flying.length - 1; i >= 0; i--) { this.flying[i].age += dt; if (this.flying[i].age >= this.flying[i].life) this.flying.splice(i, 1); }
    for (const b of this.flying) {
      const slow = Math.exp(-dt * (b.bit.float ? 3 : 0.5));
      b.vx *= slow; b.vz *= slow; b.vy = b.vy * (b.bit.float ? slow : 1) - (b.bit.float ? 3.5 : 15) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const floor = this.surface(b.x, b.z) + b.size * b.bit.tall * 0.5;
      if (b.y < floor) { b.y = floor; if (b.vy < -1.2 && !b.bit.float) { b.vy *= -0.42; b.vx *= 0.65; b.vz *= 0.65; } else { b.vy = 0; b.vx *= 0.8; b.vz *= 0.8; } } else b.spin += dt * 13;
      const s = b.size * (1 - smooth(b.life - 0.25, b.life, b.age));
      this.matrix.compose(this.at.set(b.x, b.y, b.z), this.turn.setFromEuler(this.euler.set(b.spin, b.spin * 0.7, b.spin * 0.4)), this.size.set(s, s * b.bit.tall, s * b.bit.wide));
      this.bits.setMatrixAt(n, this.matrix);
      this.bits.setColorAt(n++, b.bit.colours[Math.floor(b.life * 1000) % b.bit.colours.length]);
    }
    this.bits.count = n;
    this.bits.visible = n > 0;
    this.bits.instanceMatrix.needsUpdate = this.bits.instanceColor!.needsUpdate = true;
  }

  clear(): void {
    this.flying.length = 0;
    this.swoosh.clear();
    this.whirl.clear();
    for (const s of this.stars) s.age = 9;
    for (const r of this.rings) r.age = 9;
    for (const l of this.lanes) { l.owner = 0; l.mesh.visible = false; }
    this.puffs.clear();
    this.update(0, this.time);
  }
}

/** A ribbon of light behind something swung or thrown, from `edge` coloured at its far side to `inner`. */
class Swoosh {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private path: { tip: THREE.Vector3; mid: THREE.Vector3; time: number }[] = [];
  private readonly tip = new THREE.Vector3();
  private readonly mid = new THREE.Vector3();

  constructor(private readonly edge: [number, number, number], private readonly inner: [number, number, number], private readonly lingers = LINGERS) {
    const ribbon = new THREE.BufferGeometry();
    ribbon.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    ribbon.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 8), 4));
    ribbon.setIndex(strip(TRAIL));
    this.mesh = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 4;
  }

  /** Where it is this instant: its end, and part way down. */
  add(tip: THREE.Vector3, mid: THREE.Vector3, time: number): void { this.path.unshift({ tip: tip.clone(), mid: mid.clone(), time }); }

  draw(time: number): void {
    this.path = this.path.filter((p) => time - p.time < this.lingers);
    const path = this.path, n = path.length - 1;
    this.mesh.visible = n >= 2;
    if (n < 2) return;
    const p = this.mesh.geometry.getAttribute('position'), c = this.mesh.geometry.getAttribute('color'), { tip, mid, edge, inner } = this;
    for (let i = 0; i < TRAIL; i++) {
      const f = (i / (TRAIL - 1)) * (n - 0.001), j = Math.floor(f), k = f - j, near = (o: number) => path[clamp(j + o, 0, n)];
      curve(near(-1).tip, near(0).tip, near(1).tip, near(2).tip, k, tip);
      curve(near(-1).mid, near(0).mid, near(1).mid, near(2).mid, k, mid);
      const left = 1 - (time - (path[j].time + (path[j + 1].time - path[j].time) * k)) / this.lingers, v = clamp(left) * clamp((TRAIL - 1 - i) / 8);
      mid.lerp(tip, 0.7 * (1 - v));
      p.setXYZ(i * 2, tip.x, tip.y, tip.z); p.setXYZ(i * 2 + 1, mid.x, mid.y, mid.z);
      c.setXYZW(i * 2, ...edge, v ** 0.6); c.setXYZW(i * 2 + 1, ...inner, v * 0.35);
    }
    p.needsUpdate = c.needsUpdate = true;
  }

  clear(): void { this.path.length = 0; this.mesh.visible = false; }
}

/** The triangles of a strip `pairs` pairs of corners long. */
function strip(pairs: number): number[] {
  const index: number[] = [];
  for (let i = 0; i < pairs - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return index;
}

/** A smooth curve from `b` to `c`, on its way from `a` to `d`. */
function curve(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number, out: THREE.Vector3): void {
  const one = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  out.set(one(a.x, b.x, c.x, d.x), one(a.y, b.y, c.y, d.y), one(a.z, b.z, c.z, d.z));
}

/** A brushed strip of warning paint: pale to begin with, filling with orange from the Roly outwards. */
function laneMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide, uniforms: { uFill: { value: 0 } },
    vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vUv;
uniform float uFill;
void main() {
  float side = abs(vUv.x * 2.0 - 1.0) + 0.05 * sin(vUv.y * 41.0 + sin(vUv.y * 17.0) * 2.0);
  float inside = smoothstep(1.0, 0.9, side) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.94, vUv.y + side * 0.07);
  float rim = smoothstep(0.72, 0.86, side);
  float full = smoothstep(uFill + 0.02, uFill - 0.02, vUv.y + 0.05 * side);
  // Arrowheads running along it.
  float arrows = smoothstep(0.42, 0.5, fract(vUv.y * 6.0 - side * 0.45 - uFill * 2.0)) * smoothstep(0.98, 0.9, fract(vUv.y * 6.0 - side * 0.45 - uFill * 2.0));
  vec3 colour = mix(vec3(1.0, 0.78, 0.36), vec3(0.98, 0.3, 0.07), full);
  float a = inside * (0.2 + 0.32 * full + 0.4 * rim + 0.2 * arrows) * smoothstep(0.0, 0.15, uFill);
  gl_FragColor = vec4(colour, a);
  #include <colorspace_fragment>
}`,
  });
}

/** The star: spiky, orange outside to nearly white in the middle, as comics draw a bonk. */
function starPicture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d')!, odd = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  const spikes = (n: number, out: number, dip: number, fill: string, seed: number) => {
    pen.beginPath();
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? dip * (0.85 + 0.3 * odd(i, seed)) : out * (0.72 + 0.28 * odd(i, seed + 3)), a = (i / (n * 2)) * 2 * Math.PI; pen[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    pen.closePath(); pen.fillStyle = fill; pen.fill();
  };
  spikes(11, 124, 58, '#f2762e', 1); spikes(11, 104, 48, '#ffc23a', 1); spikes(9, 74, 34, '#fffbe8', 5);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}
