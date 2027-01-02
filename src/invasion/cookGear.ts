import * as THREE from 'three';
import type { Ground } from './effects';
import { SOUP } from './fight';
import { clamp, smooth } from './poses';
import { type Figure, finish } from './rig';

/** The pot lid on its own, lying flat, cut from the one the Cook holds: for while it's flying. */
export function buildLid(cook: Figure): THREE.Mesh {
  const held = cook.bones.findIndex((b) => b.name === 'shield'), at = cook.bones[held].at, from = cook.geometry.index!, joint = cook.geometry.getAttribute('skinIndex'), weight = cook.geometry.getAttribute('skinWeight');
  const mine = (v: number) => [0, 1, 2, 3].some((k) => joint.getComponent(v, k) === held && weight.getComponent(v, k) > 0.5), index: number[] = [];
  for (let i = 0; i < from.count; i += 3) { const corners = [from.getX(i), from.getX(i + 1), from.getX(i + 2)]; if (corners.every(mine)) index.push(...corners); }
  const shape = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'gloss']) shape.setAttribute(name, cook.geometry.getAttribute(name).clone());
  shape.setIndex(index);
  // (It's held on edge, leaning a little.)
  shape.translate(-at[0], -at[1], -at[2]).rotateZ(Math.PI / 2 - 0.12).scale(1.35, 1.35, 1.35);
  const lid = new THREE.Mesh(shape, finish({ value: 0 }));
  lid.castShadow = true;
  lid.frustumCulled = lid.visible = false;
  lid.raycast = () => {};
  return lid;
}

const RINGS = 10, SIDES = 56;

/** Soup: a glossy puddle draped over the street, and the ladleful on its way there. */
export class SoupPicture {
  readonly group = new THREE.Group();
  private readonly puddle: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly blob: THREE.Mesh;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private flown = 1;

  /** `wide` is how far the puddle reaches from its middle (metres). */
  constructor(private readonly ground: Ground, private readonly wide: number = SOUP.r) {
    const shape = new THREE.BufferGeometry(), index: number[] = [], spot = new Float32Array((RINGS + 1) * (SIDES + 1) * 2);
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SIDES; s++) {
      const a = (s / SIDES) * Math.PI * 2, k = r * (SIDES + 1) + s;
      spot.set([(Math.cos(a) * r) / RINGS, (Math.sin(a) * r) / RINGS], k * 2);
      if (r < RINGS && s < SIDES) index.push(k, k + 1, k + SIDES + 1, k + 1, k + SIDES + 2, k + SIDES + 1);
    }
    shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array((spot.length / 2) * 3), 3));
    shape.setAttribute('spot', new THREE.BufferAttribute(spot, 2));
    shape.setIndex(index);
    this.puddle = new THREE.Mesh(shape, soupMaterial());
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 12), new THREE.MeshPhongMaterial({ color: '#ee7a22', emissive: '#7a2c06', shininess: 90, specular: '#ffd9a0' }));
    this.puddle.frustumCulled = this.puddle.visible = this.blob.visible = false;
    this.puddle.renderOrder = 1;
    this.group.add(this.puddle, this.blob);
    this.group.traverse((o) => { o.raycast = () => {}; });
  }

  /** Off the ladle at `from`, to land at `x`, `z`. */
  throw(from: THREE.Vector3, x: number, z: number): void { this.from.copy(from); this.to.set(x, this.ground(x, z), z); this.flown = 0; }

  splat(x: number, z: number): void {
    const p = this.puddle.geometry.getAttribute('position'), spot = this.puddle.geometry.getAttribute('spot'), r = this.wide * 1.12;
    for (let i = 0; i < p.count; i++) { const px = x + spot.getX(i) * r, pz = z + spot.getY(i) * r; p.setXYZ(i, px, this.ground(px, pz) + 0.055, pz); }
    p.needsUpdate = true;
    this.flown = 1;
  }

  /** `age` is how long the puddle's been there, or null if there's none. */
  update(dt: number, age: number | null): void {
    this.flown = Math.min(1, this.flown + dt / (SOUP.lands - SOUP.releases));
    const u = this.flown;
    this.blob.visible = u < 1;
    if (u < 1) {
      this.blob.position.lerpVectors(this.from, this.to, u);
      this.blob.position.y += 4 * 0.55 * u * (1 - u);
      this.blob.scale.set(1 + 0.25 * Math.sin(u * 20), 1 - 0.2 * Math.sin(u * 20), 1.3);
    }
    this.puddle.visible = age !== null;
    if (age === null) return;
    const grown = clamp(age / 0.3), { uSize, uTime, uFade } = this.puddle.material.uniforms;
    // Out past its edge and back a little, then away down the drain.
    uSize.value = (1 + 0.16 * Math.sin(grown * Math.PI)) * (1 - (1 - grown) ** 3) * (1 - 0.55 * smooth(SOUP.lasts - 0.7, SOUP.lasts, age));
    uTime.value = age;
    uFade.value = 1 - smooth(SOUP.lasts - 0.45, SOUP.lasts, age);
  }

  clear(): void { this.flown = 1; this.update(0, null); }
}

/** Thick orange soup with a wobbling lip, slow swirls, a wet shine, and bits of carrot, bean and parsley. */
function soupMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uSize: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `attribute vec2 spot;
varying vec2 vSpot;
varying vec3 vToEye;
void main() { vSpot = spot; vToEye = cameraPosition - position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vSpot;
varying vec3 vToEye;
uniform float uSize, uTime, uFade;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float depth(vec2 p) {
  float a = atan(p.y, p.x), r = length(p) / max(uSize, 0.01);
  float lip = 0.88 + 0.035 * sin(a * 3.0 + 0.6) + 0.035 * sin(a * 5.0 + 1.0) + 0.03 * sin(a * 8.0 - 2.0) + 0.012 * sin(a * 7.0 + uTime * 5.0);
  float splash = 1e3;
  for (int i = 0; i < 9; i++) { float k = float(i), b = k * 0.698 + 0.35 * hash(vec2(k, 3.0)); splash = min(splash, length(p / max(uSize, 0.01) - vec2(cos(b), sin(b)) * (0.94 + 0.05 * hash(vec2(k, 7.0)))) / (0.03 + 0.03 * hash(vec2(k, 1.0)))); }
  return max(lip - r, (1.0 - splash) * 0.04);
}
void main() {
  float d = depth(vSpot);
  if (d < 0.0) discard;
  vec2 q = vSpot * 5.0;
  float swirl = noise(q + 0.5 * vec2(sin(q.y * 1.3 + uTime * 0.7), cos(q.x * 1.3 - uTime * 0.6)));
  vec3 colour = mix(vec3(0.46, 0.075, 0.006), vec3(0.85, 0.24, 0.02), smoothstep(0.15, 0.85, swirl));
  colour = mix(vec3(0.27, 0.035, 0.004), colour, smoothstep(0.0, 0.1, d));
  // Bits floating in it, each in its own square.
  vec2 cell = floor(vSpot * 6.5), in_ = fract(vSpot * 6.5) - 0.5;
  float pick = hash(cell + 5.0);
  vec2 off = (vec2(hash(cell), hash(cell + 9.0)) - 0.5) * 0.5 + 0.05 * vec2(sin(uTime * 1.4 + pick * 20.0), cos(uTime * 1.1 + pick * 30.0));
  float bit = length((in_ - off) * vec2(1.0, 1.0 + step(0.5, pick) * 0.7));
  vec3 veg = pick > 0.82 ? vec3(1.0, 0.36, 0.02) : pick > 0.66 ? vec3(0.16, 0.36, 0.04) : vec3(0.13, 0.018, 0.012);
  if (pick > 0.5 && d > 0.09) colour = mix(colour, veg * (1.15 - bit), smoothstep(0.21, 0.16, bit));
  // The lip swells up, so it catches the light all round, and slow ripples cross the middle.
  vec2 e = vec2(0.012, 0.0);
  vec2 slope = vec2(depth(vSpot + e.xy) - d, depth(vSpot + e.yx) - d) / e.x * smoothstep(0.14, 0.0, d);
  slope += 0.28 * vec2(noise(q * 1.6 + uTime) - 0.5, noise(q * 1.6 - uTime + 7.0) - 0.5);
  vec3 up = normalize(vec3(-slope.x * 0.75, 1.0, -slope.y * 0.75)), eye = normalize(vToEye), sun = normalize(vec3(-0.5, 0.62, 0.35));
  colour *= 0.72 + 0.4 * max(dot(up, sun), 0.0);
  colour += vec3(1.0, 0.9, 0.68) * pow(max(dot(up, normalize(sun + eye)), 0.0), 90.0) * 0.8;
  colour += vec3(0.8, 0.72, 0.62) * 0.16 * pow(1.0 - max(dot(up, eye), 0.0), 4.0);
  gl_FragColor = vec4(colour, uFade * smoothstep(0.0, 0.012, d) * 0.97);
  #include <colorspace_fragment>
}`,
  });
}
