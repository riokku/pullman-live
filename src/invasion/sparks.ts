import * as THREE from 'three';
import type { Ground } from './effects';
import { smooth } from './poses';

/** What spells are drawn with: glowing sparks that face you, and pictures of light laid on the street. */

/** Paints a picture in white, to be tinted. */
export function paint(size: number, draw: (pen: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = pen.strokeStyle = '#fff';
  draw(pen, size);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** A soft round glow. */
export const glowPicture = () => paint(128, (pen, s) => {
  const fade = pen.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, alpha] of [[0, 1], [0.25, 0.75], [0.6, 0.2], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${alpha})`);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, s, s);
});
/** A thin four-pointed twinkle. */
export const twinklePicture = () => paint(128, (pen, s) => {
  pen.translate(s / 2, s / 2);
  pen.shadowColor = '#fff';
  pen.shadowBlur = 10;
  pen.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = s * (i % 2 ? 0.09 : 0.42); pen.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
  pen.fill();
});

/** One spark: where it is and going, how long it lasts (seconds), its size, how fast it slows, falls and turns, and its colour from first to last. */
export interface Spark { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life: number; size: number; colour: THREE.Color; fades?: THREE.Color; alpha?: number; drag?: number; fall?: number; turn?: number }
type Lit = Required<Spark> & { age: number; spin: number };

/** A cloud of sparks drawn at one go. */
export class Sparks {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private lit: Lit[] = [];
  private readonly at: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly spin: THREE.InstancedBufferAttribute;
  private readonly colour = new THREE.Color();

  constructor(picture: THREE.Texture, private readonly most: number, private readonly random: () => number, blending: THREE.Blending = THREE.AdditiveBlending) {
    const flat = new THREE.PlaneGeometry(1, 1), shape = new THREE.InstancedBufferGeometry();
    shape.setIndex(flat.index);
    shape.setAttribute('position', flat.getAttribute('position'));
    shape.setAttribute('uv', flat.getAttribute('uv'));
    const each = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    shape.setAttribute('at', this.at = each(4));
    shape.setAttribute('tint', this.tint = each(4));
    shape.setAttribute('spin', this.spin = each(1));
    shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending, uniforms: { picture: { value: picture } },
      vertexShader: `attribute vec4 at, tint;
attribute float spin;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  vUv = uv;
  vTint = tint;
  float s = sin(spin), c = cos(spin);
  vec4 spot = viewMatrix * vec4(at.xyz, 1.0);
  spot.xy += mat2(c, s, -s, c) * position.xy * at.w;
  gl_Position = projectionMatrix * spot;
}`,
      fragmentShader: `uniform sampler2D picture;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  gl_FragColor = vec4(vTint.rgb, vTint.a * texture2D(picture, vUv).a);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    this.mesh.raycast = () => {};
  }

  add(spark: Spark): void {
    if (this.lit.length >= this.most) return;
    this.lit.push({ vx: 0, vy: 0, vz: 0, fades: spark.colour, alpha: 1, drag: 1, fall: 0, turn: 0, ...spark, age: 0, spin: this.random() * 6 });
  }

  update(dt: number): void {
    for (const s of this.lit) s.age += dt;
    this.lit = this.lit.filter((s) => s.age < s.life);
    for (const [i, s] of this.lit.entries()) {
      const slow = Math.exp(-dt * s.drag), u = s.age / s.life, size = s.size * smooth(-0.04, 0.12, u) * (1 - 0.5 * smooth(0.6, 1, u));
      s.vx *= slow; s.vy = s.vy * slow - s.fall * dt; s.vz *= slow;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      this.colour.lerpColors(s.colour, s.fades, u);
      this.at.setXYZW(i, s.x, s.y, s.z, size);
      this.tint.setXYZW(i, this.colour.r, this.colour.g, this.colour.b, s.alpha * (1 - smooth(0.55, 1, u)));
      this.spin.setX(i, s.spin += s.turn * dt);
    }
    this.mesh.geometry.instanceCount = this.lit.length;
    this.mesh.visible = this.lit.length > 0;
    this.at.needsUpdate = this.tint.needsUpdate = this.spin.needsUpdate = true;
  }

  clear(): void { this.lit = []; this.update(0); }
}

const SQUARES = 24;
/** A picture of light lying on the street, following its slopes. */
export class StreetLight {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly flat: Float32Array;

  constructor(picture: THREE.Texture, colour: string, private readonly ground: Ground) {
    const shape = new THREE.PlaneGeometry(2, 2, SQUARES, SQUARES).rotateX(-Math.PI / 2);
    this.flat = new Float32Array(shape.getAttribute('position').array);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: picture, color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    this.mesh.raycast = () => {};
  }

  /** Shows it round a spot, `r` metres to each side, turned by so much. */
  show(x: number, z: number, r: number, turn: number, alpha: number): void {
    this.mesh.visible = alpha > 0.01;
    if (!this.mesh.visible) return;
    this.mesh.material.opacity = alpha;
    const p = this.mesh.geometry.getAttribute('position'), c = Math.cos(turn) * r, s = Math.sin(turn) * r;
    for (let i = 0; i < p.count; i++) {
      const u = this.flat[i * 3], v = this.flat[i * 3 + 2], px = x + u * c - v * s, pz = z + u * s + v * c;
      p.setXYZ(i, px, this.ground(px, pz) + 0.07, pz);
    }
    p.needsUpdate = true;
  }

  hide(): void { this.mesh.visible = false; }
}
