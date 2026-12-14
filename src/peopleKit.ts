import * as THREE from 'three';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { box, paintedLight } from './vehicleKit';

/**
 * The storybook people (docs/storybook-style.md: stocky, heads about 1/5 of their height, big
 * hands and feet, broad shoulders, one bold colour shape for each piece of clothing), built in code
 * like the cars (decision 0028). Each look is one geometry, standing at the origin with its feet on
 * the ground and facing +z, about 1.65 m tall (children smaller). Its corners carry:
 *
 * - `color`: the clothes, skin and hair, with the painted light (warm on top, cool underneath);
 * - `paint`: 0 everywhere, so each look keeps its own colours (see `paintByInstance`);
 * - `limb`: which limb a corner moves with and where that limb's joint is, so the people walk in
 *   the graphics card (see `walkCycle`).
 */

/** How tall a grown-up stands (metres); a look's `height` scales it. */
const TALL = 1.65;
/** Joints, for a grown-up: hips, knees and shoulders (heights in metres) and how far out. */
const HIP_Y = 0.66;
const KNEE_Y = 0.34;
const HIP_X = 0.1;
const SHOULDER_Y = 1.17;
/** The head's middle and radius: 0.36 m of a 1.65 m person, about 1/4.6 of their height. */
const HEAD_Y = 1.42;
const HEAD_R = 0.17;

/** Which way each limb swings: the `limb` attribute's fourth number (0 for the body, which only bobs). */
export const LIMB = { body: 0, leftThigh: 1, rightThigh: 2, leftShin: 3, rightShin: 4, leftArm: 5, rightArm: 6 } as const;

export type HairStyle = 'short' | 'crop' | 'bob' | 'long' | 'bun' | 'ponytail' | 'curly' | 'bald';
export type TopKind = 'tee' | 'sweater' | 'hoodie' | 'jacket' | 'coat' | 'dress';
export type BottomKind = 'jeans' | 'shorts' | 'skirt';
export type Hat = 'none' | 'cap' | 'beanie';
export type Extra = 'backpack' | 'bag' | 'scarf' | 'glasses' | 'beard';

export interface PersonSpec {
  /** Overall size: 1 for a grown-up, about 0.68 for a child. */
  height: number;
  /** How broad they are across the shoulders and body (0.9 slim to 1.2 broad). */
  build: number;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  top: TopKind;
  topColour: string;
  /** A second colour: a jacket's shirt, a hoodie's pocket, a coat's buttons. */
  trim: string;
  bottom: BottomKind;
  bottomColour: string;
  shoes: string;
  hat: Hat;
  hatColour: string;
  extras: Extra[];
  /** The backpack's or bag's colour. */
  carry: string;
}

const SKINS = ['#f3d4b8', '#e6b48a', '#cf9668', '#ad7146', '#875233', '#5c3823'];
const HAIR = ['#2a1d16', '#4a2f1e', '#1c1a1f', '#7a4a26', '#b07a3a', '#dcbc6a', '#9a9a98', '#c0482c', '#e8e2d0'];
/** Bold tops, with WSU crimson and grey a little more often. */
const TOPS = ['#981e32', '#981e32', '#8e9298', '#2c3e66', '#3f6b4a', '#d1a43a', '#7fb0d8', '#e07a5f', '#6b5b95', '#f2efe8', '#2b2b30', '#2f8f8a', '#e08a2e', '#e89ab0', '#5f8f3a'];
const BOTTOMS = ['#3d5a80', '#2b3a55', '#b9a27a', '#2b2b30', '#6f7278', '#6b4a33', '#5e6b3a', '#7d2633'];
const SHOES = ['#f4f1ea', '#2b2b30', '#7a4a2a', '#c43c3c', '#3d5a80'];
const HATS = ['#981e32', '#2b2b30', '#d1a43a', '#2c3e66', '#e07a5f', '#3f6b4a'];
const CARRY = ['#2b2b30', '#981e32', '#3f6b4a', '#d1a43a', '#2c3e66', '#8a5a3a', '#e07a5f'];
const EYES = '#2a2320';
const GLASSES = '#9fc3d6';

const HAIR_STYLES: HairStyle[] = ['short', 'bob', 'crop', 'long', 'curly', 'bun', 'ponytail', 'bald'];
/** (Seven, against eight hair styles, so no two looks share both.) */
const TOP_KINDS: TopKind[] = ['tee', 'hoodie', 'sweater', 'jacket', 'coat', 'tee', 'dress'];

/** How many looks the town's walkers share (each also takes its own height, so no two crowds match). */
export const PEOPLE_LOOKS = 36;

/**
 * The town's walkers: `count` looks, picked from the lists above with a fixed seed. Skin, hair and
 * clothes go round their lists in turn (each a different length, so they mix), and the colours are
 * picked at random. Every sixth is a child.
 */
export function peopleSpecs(count = PEOPLE_LOOKS, seed = 2026): PersonSpec[] {
  const rand = seededRandom(seed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const specs: PersonSpec[] = [];
  for (let i = 0; i < count; i++) {
    const child = i % 6 === 5;
    const top = TOP_KINDS[i % TOP_KINDS.length];
    const hairStyle = HAIR_STYLES[(i * 3) % HAIR_STYLES.length];
    const older = !child && rand() < 0.2;
    const extras: Extra[] = [];
    // Students carry backpacks; others a bag, a scarf, glasses or (grown-ups only) a beard.
    if (rand() < (child ? 0.7 : 0.4)) extras.push('backpack');
    else if (rand() < 0.3) extras.push('bag');
    if (top !== 'tee' && top !== 'dress' && rand() < 0.3) extras.push('scarf');
    if (rand() < (older ? 0.6 : 0.2)) extras.push('glasses');
    if (!child && top !== 'dress' && hairStyle !== 'long' && hairStyle !== 'bun' && rand() < 0.25) extras.push('beard');
    const hat: Hat = hairStyle === 'bald' || rand() > 0.3 ? 'none' : rand() < 0.5 ? 'cap' : 'beanie';
    specs.push({
      height: child ? 0.68 : 0.94 + rand() * 0.12,
      build: child ? 1 : 0.9 + rand() * 0.3,
      // (Moved on one each six, so the children, every sixth, don't all share one skin.)
      skin: SKINS[(i + Math.floor(i / 6)) % SKINS.length],
      hair: older ? (rand() < 0.5 ? '#9a9a98' : '#e8e2d0') : pick(HAIR.slice(0, 8)),
      hairStyle,
      top,
      topColour: pick(TOPS),
      trim: pick(['#f2efe8', '#2b2b30', '#d1a43a', '#8e9298']),
      bottom: top === 'dress' ? 'skirt' : rand() < 0.22 ? 'shorts' : rand() < 0.12 ? 'skirt' : 'jeans',
      bottomColour: pick(BOTTOMS),
      shoes: pick(SHOES),
      hat,
      hatColour: pick(HATS),
      extras,
      carry: pick(CARRY),
    });
  }
  return specs;
}

/** One person's shape, as described in the file's opening comment. */
export function buildPerson(spec: PersonSpec): THREE.BufferGeometry {
  const parts = new PersonParts(spec);
  parts.build();
  return parts.finish();
}

/** The town's walkers, one geometry each. */
export function buildPeople(count = PEOPLE_LOOKS): THREE.BufferGeometry[] {
  return peopleSpecs(count).map(buildPerson);
}

/** A shape's corners, gathered with their colour and limb, then scaled to the person's size. */
class PersonParts {
  private readonly positions: number[] = [];
  private readonly colours: number[] = [];
  private readonly limbs: number[] = [];
  private readonly light = new THREE.Color();
  private readonly colour = new THREE.Color();

  constructor(private readonly spec: PersonSpec) {}

  /** Adds a shape in a colour, moving with `limb` about its joint `pivot` (none for the body). */
  add(geometry: THREE.BufferGeometry, colour: string, limb: number = LIMB.body, pivot: [number, number, number] = [0, 0, 0]): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    this.colour.set(colour);
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      this.positions.push(position.getX(i), y, position.getZ(i));
      paintedLight(y, TALL, this.light);
      this.colours.push(this.colour.r * this.light.r, this.colour.g * this.light.g, this.colour.b * this.light.b);
      this.limbs.push(pivot[0], pivot[1], pivot[2], limb);
    }
  }

  build(): void {
    const s = this.spec;
    const w = s.build;
    const shoulderX = 0.24 * w + 0.08;
    const legColour = s.bottom === 'jeans' ? s.bottomColour : s.skin;
    const sleeves = s.top === 'tee' || s.top === 'dress' ? s.skin : s.topColour;
    for (const side of [1, -1]) {
      const left = side > 0;
      const hip: [number, number, number] = [side * HIP_X, HIP_Y, 0];
      const knee: [number, number, number] = [side * HIP_X, KNEE_Y, 0];
      const thigh = left ? LIMB.leftThigh : LIMB.rightThigh;
      // The shin's joint is the knee; the walk cycle finds the hip above it (see `walkCycle`).
      const shin = (left ? LIMB.leftShin : LIMB.rightShin) + (HIP_Y - KNEE_Y);
      // Big feet, a shin and a thigh.
      this.add(box(0.15, 0.1, 0.3, side * HIP_X, 0, 0.045), s.shoes, shin, knee);
      this.add(cylinder(0.068, 0.075, 0.08, KNEE_Y + 0.02, side * HIP_X, 0), legColour, shin, knee);
      this.add(cylinder(0.085, 0.075, KNEE_Y - 0.02, HIP_Y + 0.02, side * HIP_X, 0), s.bottom === 'skirt' ? s.skin : s.bottomColour, thigh, hip);
      // Arms: a sleeve (or bare arm), a forearm and a big hand.
      const arm = left ? LIMB.leftArm : LIMB.rightArm;
      const shoulder: [number, number, number] = [side * shoulderX, SHOULDER_Y, 0];
      this.add(cylinder(0.072, 0.066, 0.94, SHOULDER_Y + 0.03, side * shoulderX, 0), s.top === 'tee' ? s.topColour : sleeves, arm, shoulder);
      this.add(cylinder(0.062, 0.058, 0.76, 0.95, side * shoulderX, 0), sleeves, arm, shoulder);
      this.add(ball(0.08, side * shoulderX, 0.7, 0.01), s.skin, arm, shoulder);
    }
    // Hips, and a skirt over them.
    this.add(box(0.36 * w, 0.18, 0.24 * w, 0, HIP_Y - 0.06, 0), s.bottom === 'skirt' ? s.topColour : s.bottomColour);
    if (s.bottom === 'skirt') this.add(cylinder(0.21 * w, 0.29 * w, 0.44, 0.86, 0, 0, 8), s.top === 'dress' ? s.topColour : s.bottomColour);
    this.addTop();
    // Neck, head and face.
    this.add(cylinder(0.075, 0.075, 1.18, 1.28, 0, 0), s.skin);
    this.add(new THREE.IcosahedronGeometry(HEAD_R, 1).scale(1, 1.06, 0.96).translate(0, HEAD_Y, 0), s.skin);
    for (const side of [1, -1]) this.add(box(0.036, 0.055, 0.02, side * 0.062, HEAD_Y + 0.005, HEAD_R * 0.93), EYES);
    this.add(box(0.05, 0.06, 0.05, 0, HEAD_Y - 0.06, HEAD_R * 0.92), shade(s.skin, 0.9));
    if (s.extras.includes('glasses')) {
      for (const side of [1, -1]) this.add(box(0.09, 0.075, 0.015, side * 0.062, HEAD_Y - 0.008, HEAD_R * 0.98), GLASSES);
      this.add(box(0.25, 0.022, 0.02, 0, HEAD_Y + 0.045, HEAD_R * 0.98), EYES);
    }
    if (s.extras.includes('beard')) this.add(dome(0.16, 0, HEAD_Y - 0.03, 0.01, Math.PI * 0.62, Math.PI, Math.PI, Math.PI), s.hair);
    this.addHair();
    this.addHat();
    if (s.extras.includes('scarf')) {
      this.add(cylinder(0.13, 0.14, 1.16, 1.25, 0, 0, 8), s.carry);
      this.add(box(0.08, 0.3, 0.03, 0.06, 0.88, 0.16 * w), s.carry);
    }
    if (s.extras.includes('backpack')) {
      this.add(box(0.32, 0.4, 0.15, 0, 0.78, -0.13 * w - 0.08), s.carry);
      this.add(box(0.26, 0.12, 0.05, 0, 0.86, -0.13 * w - 0.17), shade(s.carry, 0.8));
    }
    if (s.extras.includes('bag')) {
      this.add(box(0.05, 0.62, 0.03, 0, -0.31, 0).rotateZ(0.7).translate(0, 0.98, 0.15 * w), s.carry);
      this.add(box(0.08, 0.24, 0.26, -(0.2 * w + 0.07), 0.62, 0), s.carry);
    }
  }

  /** The body's top: a T-shirt, sweater, hoodie, open jacket, long coat or dress, broad at the shoulders. */
  private addTop(): void {
    const s = this.spec;
    const w = s.build;
    const bottom = s.top === 'coat' ? 0.5 : s.top === 'dress' ? 0.82 : 0.66;
    this.add(cylinder(0.27 * w, 0.21 * w, bottom, 1.22, 0, 0, 6).scale(1, 1, 0.64), s.topColour);
    // Shoulders: a soft rounded top so the arms meet the body.
    this.add(new THREE.IcosahedronGeometry(0.2, 1).scale(1.45 * w, 0.5, 0.75 * w).translate(0, 1.18, 0), s.topColour);
    const front = 0.17 * w;
    if (s.top === 'jacket') this.add(box(0.12, 0.5, 0.02, 0, 0.68, front), s.trim);
    if (s.top === 'coat') for (const y of [0.7, 0.86, 1.02]) this.add(box(0.035, 0.035, 0.02, 0, y, front + 0.01), s.trim);
    if (s.top === 'hoodie') {
      this.add(box(0.24, 0.14, 0.02, 0, 0.7, front), shade(s.topColour, 0.85));
      this.add(new THREE.IcosahedronGeometry(0.15, 1).scale(1.2, 0.7, 0.8).translate(0, 1.25, -0.15), shade(s.topColour, 0.92));
    }
    if (s.top === 'tee' || s.top === 'sweater') this.add(box(0.36 * w, 0.06, 0.2 * w, 0, 0.64, 0), shade(s.topColour, 0.85));
  }

  private addHair(): void {
    const s = this.spec;
    const r = HEAD_R + 0.016;
    switch (s.hairStyle) {
      case 'bald':
        // A ring of hair round the back, above the ears.
        this.add(dome(r - 0.01, 0, HEAD_Y, -0.005, Math.PI * 0.42, Math.PI * 0.62, -Math.PI * 0.15, Math.PI * 1.3), s.hair);
        return;
      case 'crop':
        this.add(dome(r - 0.004, 0, HEAD_Y, -0.005, 0, Math.PI * 0.34), s.hair);
        return;
      case 'curly':
        this.add(dome(HEAD_R + 0.07, 0, HEAD_Y + 0.02, -0.03, 0, Math.PI * 0.4).scale(1, 0.95, 1), s.hair);
        this.add(dome(HEAD_R + 0.06, 0, HEAD_Y + 0.02, -0.03, Math.PI * 0.3, Math.PI * 0.66, -Math.PI * 0.12, Math.PI * 1.24), s.hair);
        return;
      default:
        break;
    }
    // A cap of hair over the top, down to the brow.
    this.add(dome(r, 0, HEAD_Y, -0.005, 0, Math.PI * 0.37), s.hair);
    // Down the back of the head, and to the jaw for a bob or long hair.
    const low = s.hairStyle === 'bob' || s.hairStyle === 'long' ? Math.PI * 0.68 : Math.PI * 0.55;
    const round = s.hairStyle === 'bob' || s.hairStyle === 'long' ? Math.PI * 1.35 : Math.PI;
    this.add(dome(r + 0.004, 0, HEAD_Y, -0.01, Math.PI * 0.3, low, Math.PI / 2 - round / 2, round), s.hair);
    if (s.hairStyle === 'long') this.add(box(0.32, 0.4, 0.07, 0, 1.08, -0.13), s.hair);
    if (s.hairStyle === 'bun' && s.hat === 'none') this.add(ball(0.085, 0, HEAD_Y + 0.17, -0.1), s.hair);
    if (s.hairStyle === 'ponytail') this.add(cylinder(0.04, 0.06, -0.3, 0, 0, 0, 6).rotateX(0.35).translate(0, HEAD_Y + 0.05, -HEAD_R - 0.02), s.hair);
  }

  private addHat(): void {
    const s = this.spec;
    if (s.hat === 'none') return;
    const r = HEAD_R + 0.03;
    this.add(dome(r, 0, HEAD_Y + 0.01, -0.01, 0, Math.PI * 0.36), s.hatColour);
    if (s.hat === 'cap') this.add(box(0.22, 0.025, 0.16, 0, HEAD_Y + 0.07, HEAD_R + 0.06), shade(s.hatColour, 0.85));
    if (s.hat === 'beanie') {
      this.add(cylinder(r + 0.005, r + 0.005, HEAD_Y + 0.04, HEAD_Y + 0.1, 0, -0.01, 10), shade(s.hatColour, 0.85));
      this.add(ball(0.05, 0, HEAD_Y + 0.22, -0.01), '#f2efe8');
    }
  }

  finish(): THREE.BufferGeometry {
    const scale = this.spec.height;
    const look = new THREE.BufferGeometry();
    look.setAttribute('position', new THREE.Float32BufferAttribute(this.positions.map((v) => v * scale), 3));
    look.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    look.setAttribute('paint', new THREE.Float32BufferAttribute(new Float32Array(this.positions.length / 3), 1));
    // Joints scale with the person; the shin's knee-to-hip length (its kind's fraction) does too.
    const limbs = this.limbs.map((v, i) => (i % 4 === 3 ? Math.floor(v) + (v % 1) * scale : v * scale));
    look.setAttribute('limb', new THREE.Float32BufferAttribute(limbs, 4));
    look.computeVertexNormals();
    look.computeBoundingBox();
    // For the walkers: a taller person's stride is longer.
    look.userData.height = scale;
    return look;
  }
}

/** A tapered upright cylinder from `y0` to `y1`, `r0` wide at the bottom and `r1` at the top. */
function cylinder(r1: number, r0: number, y0: number, y1: number, x: number, z: number, sides = 6): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r1, r0, y1 - y0, sides).translate(x, (y0 + y1) / 2, z);
}

function ball(r: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
}

/**
 * Part of a sphere about (x, y, z): from `from` to `to` down from the top (radians), all the way
 * round or only from `start` for `round` radians (0 is the right-hand side, +x; going round towards
 * the back, -z).
 */
function dome(r: number, x: number, y: number, z: number, from: number, to: number, start = 0, round = Math.PI * 2): THREE.BufferGeometry {
  // three.js puts a sphere's corner at angle a at (-cos a, sin a): so 0 here (+x) is its π, and going on goes towards -z.
  return new THREE.SphereGeometry(r, 9, 4, Math.PI + start, round, from, to - from).translate(x, y, z);
}

/** A colour a little darker (or lighter, above 1). */
function shade(hex: string, by: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(by).getHexString()}`;
}

/** How far along their way a walker goes in one full stride (two steps), for a grown-up (metres). */
export const STRIDE = 1.2;

/**
 * Lets an instanced material walk each instance: corners with a `limb` (see `LIMB`) swing about
 * their joint by the instance's `stride` (its phase in radians, and how much it's walking, 0 to 1).
 * The legs swing from the hips and the knees bend as each foot comes forward; the arms swing the
 * other way; and the whole body bobs a little, highest as the legs pass. Geometry without limbs
 * should carry `limb` 0s; instances not walking, `stride` 0s.
 */
export function walkCycle(material: THREE.Material): void {
  patchShader(material, 'walk-cycle', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 limb;
attribute vec2 stride;
vec3 walkTurn(vec3 p, vec3 pivot, float a) {
  vec3 d = p - pivot;
  float c = cos(a), s = sin(a);
  return pivot + vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float walkKind = floor(limb.w + 0.001);
if (walkKind > 0.5) {
  float side = mod(walkKind, 2.0) > 0.5 ? 1.0 : -1.0;
  // How far forward this side's leg is, -1 to 1.
  float forward = sin(stride.x) * side * stride.y;
  if (walkKind < 2.5) {
    transformed = walkTurn(transformed, limb.xyz, -0.42 * forward);
  } else if (walkKind < 4.5) {
    // The knee bends while this foot swings forward, then straightens to land.
    float bend = 0.8 * stride.y * max(0.0, cos(stride.x) * side);
    vec3 hip = limb.xyz + vec3(0.0, limb.w - walkKind, 0.0);
    transformed = walkTurn(walkTurn(transformed, limb.xyz, bend), hip, -0.42 * forward);
  } else {
    transformed = walkTurn(transformed, limb.xyz, 0.42 * forward);
  }
}
transformed.y += 0.035 * stride.y * (abs(cos(stride.x)) - 0.64);
transformed.x += 0.012 * stride.y * sin(stride.x);`);
  });
}

/**
 * Lets an instanced material raise each instance's arms (after `walkCycle`, whose `walkTurn` it
 * uses): the instance's `gesture` is how far the left and right arms swing up forward from the
 * shoulder (radians: 0 hanging down, π/2 straight out in front, π straight up; less than 0 back).
 * For people talking with their hands, throwing and catching (see `groupLife.ts`).
 */
export function gestureArms(material: THREE.Material): void {
  patchShader(material, 'gesture-arms', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 gesture;`)
      .replace('#include <project_vertex>', `float gestureKind = floor(limb.w + 0.001);
if (gestureKind > 4.5) {
  transformed = walkTurn(transformed, limb.xyz, -(gestureKind < 5.5 ? gesture.x : gesture.y));
}
#include <project_vertex>`);
  });
}
