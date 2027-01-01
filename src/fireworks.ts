import * as THREE from 'three';
import { seededRandom } from './random';

/**
 * Fireworks: shells go up one after another, burst, hang and fall. The rules are `showAt` (which
 * shells are up when) and the graphics card works out every spark from its shell's numbers, so the
 * whole show costs one draw.
 */
export type Burst = 'ball' | 'ring' | 'willow' | 'palm' | 'double';
export interface Shell { /** Seconds since it left the ground. */ age: number; x: number; y: number; z: number; /** How far its sparks fly (m). */ size: number; kind: Burst; colour: number; second: number }

export const COLOURS = ['#ff5a4a', '#ffd76a', '#6fb7ff', '#ffffff', '#7be08a', '#d58cff', '#ff9a3d'];
const KINDS: readonly Burst[] = ['ball', 'willow', 'double', 'ring', 'ball', 'palm'];
/** Seconds going up, and until the last spark has gone. */
export const RISE = 1.9, LASTS = 6.4;
/** Shells up at once, at the most. */
export const SLOTS = 9;
/** One every this long (s), and every `ROUND` shells a quick run of them together. */
const EVERY = 1.25, ROUND = 16, RUN = 5;
const HIGH = [78, 122] as const, SPREAD = 58;

/** When the `n`th shell goes up (s): a steady show, with a burst of them at the end of each round. */
function leaves(n: number): number {
  const round = Math.floor(n / ROUND), i = n % ROUND, calm = ROUND - RUN;
  return round * (calm * EVERY + RUN * 0.28 + 4) + (i < calm ? i * EVERY : calm * EVERY + (i - calm) * 0.28);
}

/** The shells in the air `t` seconds into the show, each in the slot it keeps (null is empty). `x`, `y`, `z` are from where they're let off. Nothing new goes up after `until`. */
export function showAt(t: number, until = Infinity): (Shell | null)[] {
  const slots: (Shell | null)[] = new Array<Shell | null>(SLOTS).fill(null);
  const each = (ROUND - RUN) * EVERY + RUN * 0.28 + 4, from = Math.max(0, (Math.floor(t / each) - 1) * ROUND);
  for (let n = from; leaves(n) <= Math.min(t, until); n++) {
    const age = t - leaves(n);
    if (age >= LASTS) continue;
    const r = seededRandom(n * 7919 + 4), kind = KINDS[Math.floor(r() * KINDS.length)], colour = Math.floor(r() * COLOURS.length);
    slots[n % SLOTS] = {
      age, kind, colour: kind === 'willow' ? 1 : colour, second: (colour + 1 + Math.floor(r() * (COLOURS.length - 1))) % COLOURS.length,
      x: (r() - 0.5) * 2 * SPREAD, z: (r() - 0.5) * SPREAD, y: HIGH[0] + r() * (HIGH[1] - HIGH[0]), size: kind === 'willow' ? 60 : 36 + r() * 20,
    };
  }
  return slots;
}

/** Dots in each spark's tail, and how long the tail is (s). */
const TAIL = 8, TRAILS = 0.42;

/** The show itself, let off from the group's place. */
export class Fireworks {
  readonly group = new THREE.Group();
  private clock = 0;
  private until = Infinity;
  private readonly centres = Array.from({ length: SLOTS }, () => new THREE.Vector4(0, 0, 0, -1));
  private readonly looks = Array.from({ length: SLOTS }, () => new THREE.Vector4());
  private readonly first = Array.from({ length: SLOTS }, () => new THREE.Color());
  private readonly second = Array.from({ length: SLOTS }, () => new THREE.Color());
  private readonly flashes: THREE.Points;
  private readonly palette = COLOURS.map((c) => new THREE.Color(c));

  constructor(phone: boolean, scale: { value: number }) {
    const sparks = phone ? 90 : 190, random = seededRandom(704), slot: number[] = [], way: number[] = [], own: number[] = [];
    for (let s = 0; s < SLOTS; s++) for (let i = 0; i < sparks; i++) {
      // Evenly round a ball, near enough.
      const up = 1 - (2 * (i + 0.5)) / sparks, a = i * 2.39996, r = Math.sqrt(1 - up * up), luck = random(), off = [0, 0, 0].map(() => (random() - 0.5) * 0.16);
      for (let k = 0; k < TAIL; k++) { slot.push(s); way.push(Math.cos(a) * r + off[0], up + off[1], Math.sin(a) * r + off[2]); own.push(luck, k / TAIL); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(way, 3));
    geometry.setAttribute('slot', new THREE.Float32BufferAttribute(slot, 1));
    geometry.setAttribute('own', new THREE.Float32BufferAttribute(own, 2));
    const uniforms = { uCentre: { value: this.centres }, uLook: { value: this.looks }, uFirst: { value: this.first }, uSecond: { value: this.second }, uScale: scale };
    const sparkPaint = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform vec4 uCentre[${SLOTS}]; uniform vec4 uLook[${SLOTS}]; uniform vec3 uFirst[${SLOTS}]; uniform vec3 uSecond[${SLOTS}]; uniform float uScale;
        attribute float slot; attribute vec2 own;
        varying vec3 vColour; varying float vGlow;
        void main() {
          int s = int(slot + 0.5);
          vec4 centre = uCentre[s]; vec4 look = uLook[s];
          float age = centre.w - own.y * ${TRAILS.toFixed(2)}, kind = look.y, glow = 0.0, size = 1.5;
          vec3 at = centre.xyz; vec3 colour = uFirst[s];
          if (centre.w >= 0.0 && age >= 0.0) {
            if (age < ${RISE.toFixed(2)}) {
              // Going up: a few sparks trail behind it.
              float up = age / ${RISE.toFixed(2)};
              at = vec3(centre.x * up, centre.y * (1.0 - (1.0 - up) * (1.0 - up)), centre.z * up) - vec3(0.0, own.x * 60.0 * (1.0 - up), 0.0) + position * 0.3;
              glow = own.x < 0.22 ? 0.9 * (1.0 - own.x * 4.4) : 0.0;
              colour = vec3(1.0, 0.72, 0.4); size = 1.1;
            } else {
              float t = age - ${RISE.toFixed(2)}, life = look.z * (0.75 + 0.4 * own.x);
              vec3 way = position; float reach = 1.0;
              if (kind > 0.5 && kind < 1.5) { way = normalize(vec3(position.x, position.y * 0.06, position.z)); way.yz = mat2(0.85, -0.53, 0.53, 0.85) * way.yz; }
              if (kind > 1.5 && kind < 2.5) reach = 0.65 + 0.35 * own.x;
              if (kind > 2.5 && kind < 3.5) { float arm = floor(atan(position.z, position.x) / 0.7854 + 0.5) * 0.7854; way = normalize(vec3(cos(arm), 0.55 + 0.15 * sin(arm * 3.0), sin(arm)) + position * 0.1); reach = 0.35 + 0.75 * own.x; }
              if (kind > 3.5 && own.x < 0.4) { reach = 0.48; colour = uSecond[s]; }
              at += way * look.x * reach * (1.0 - exp(-2.3 * t)) - vec3(0.0, (kind > 1.5 && kind < 2.5 ? 2.6 : 1.5) * t * t, 0.0);
              float left = 1.0 - t / life;
              glow = left <= 0.0 ? 0.0 : pow(left, 0.7) * (1.0 - own.y * 0.85);
              // The last of them crackle.
              if (left < 0.4) glow *= 0.45 + 0.55 * step(0.5, fract(own.x * 91.0 + t * 9.0));
              colour = mix(colour, vec3(1.0), 0.75 * exp(-5.0 * t));
              size = 2.1 * (1.0 - 0.65 * own.y);
            }
          }
          vec4 mv = modelViewMatrix * vec4(at, 1.0);
          gl_Position = glow > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = glow > 0.0 ? max(1.6, size * projectionMatrix[1][1] * uScale / -mv.z) : 0.0;
          vColour = colour; vGlow = glow;
        }`,
      fragmentShader: `
        varying vec3 vColour; varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.0, d);
          gl_FragColor = vec4(vColour * (0.7 + 1.3 * a) * vGlow, a);
        }`,
    });
    const points = new THREE.Points(geometry, sparkPaint);
    // A soft flash that lights the sky round each burst.
    const flash = new THREE.BufferGeometry();
    flash.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SLOTS * 3), 3));
    flash.setAttribute('slot', new THREE.Float32BufferAttribute(Array.from({ length: SLOTS }, (_, i) => i), 1));
    this.flashes = new THREE.Points(flash, new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform vec4 uCentre[${SLOTS}]; uniform vec4 uLook[${SLOTS}]; uniform vec3 uFirst[${SLOTS}]; uniform float uScale;
        attribute float slot; varying vec3 vColour;
        void main() {
          int s = int(slot + 0.5);
          float t = uCentre[s].w - ${RISE.toFixed(2)}, glow = t > 0.0 ? 0.5 * exp(-1.6 * t) * smoothstep(0.0, 0.05, t) : 0.0;
          vec4 mv = modelViewMatrix * vec4(uCentre[s].xyz, 1.0);
          gl_Position = glow > 0.004 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = glow > 0.004 ? min(900.0, uLook[s].x * 5.0 * projectionMatrix[1][1] * uScale / -mv.z) : 0.0;
          vColour = mix(uFirst[s], vec3(1.0), 0.3) * glow;
        }`,
      fragmentShader: 'varying vec3 vColour; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(vColour * a * a, 1.0); }',
    }));
    for (const p of [points, this.flashes]) { p.frustumCulled = false; p.raycast = () => {}; p.renderOrder = 6; this.group.add(p); }
    this.group.name = 'fireworks';
    this.group.visible = false;
  }

  /** Call each frame: `on` while there's a show. The last shells finish after it's over. */
  update(dt: number, on: boolean): void {
    if (!on && !this.group.visible) { this.clock = 0; return; }
    this.until = on ? Infinity : Math.min(this.until, this.clock);
    this.clock += dt;
    let any = false;
    showAt(this.clock, this.until).forEach((shell, i) => {
      if (!shell) { this.centres[i].w = -1; return; }
      any = true;
      this.centres[i].set(shell.x, shell.y, shell.z, shell.age);
      this.looks[i].set(shell.size, ['ball', 'ring', 'willow', 'palm', 'double'].indexOf(shell.kind), shell.kind === 'willow' ? 4.2 : shell.kind === 'palm' ? 3.4 : 2.7, 0);
      this.first[i].copy(this.palette[shell.colour]);
      this.second[i].copy(this.palette[shell.second]);
    });
    this.group.visible = on || any;
  }
}
