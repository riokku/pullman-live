import * as THREE from 'three';
import type { Season } from './seasons';
import { patchShader } from './shaderPatch';

/**
 * The people of the town (decision 0246): sculpted by `tools/people/` and downloaded in one file.
 * Each stands at the origin with their feet on the ground, facing +z, at their own height, in three
 * shapes: `close` to look at, `near` across the street and `far` for the map. Their corners carry:
 *
 * - `color`: the clothes, skin and hair, with the painted light in the creases;
 * - `normal`: smooth, so they look soft and round (see `peopleFinish`);
 * - `paint`: 1 on a garment each walker may wear in another colour, else 0 (see `paintByInstance`);
 * - `limb` and `give`: which limb a corner moves with, where that limb's joint is and how much it
 *   goes along, so the people walk in the graphics card (see `walkCycle`).
 */
export const PEOPLE_URL = 'models/people/people.glb';
/** The same people in coats, hats and mittens (decision 0302), downloaded only once it's cold. */
export const WINTER_PEOPLE_URL = 'models/people/winter.glb';

/**
 * Which way each limb swings: the `limb` attribute's fourth number (0 for the body, which only
 * bobs). Its first three are the limb's joint; a shin's joint is the knee, and its fourth number's
 * fraction is how far the hip is above that. `give` is how much the corner swings with the limb (0
 * to 1), how much it bends at the knee, and 1 for hanging cloth.
 */
export const LIMB = { body: 0, leftThigh: 1, rightThigh: 2, leftShin: 3, rightShin: 4, leftArm: 5, rightArm: 6 } as const;

/** How closely a person is drawn. */
export type Detail = 'close' | 'near' | 'far';
const DETAILS: readonly Detail[] = ['close', 'near', 'far'];

/** Someone in town: their shapes, their height (1 for a grown-up of about 1.65 m) and the colour of the garment that changes. */
export interface Person {
  name: string;
  height: number;
  shapes: Record<Detail, THREE.BufferGeometry>;
  garment: THREE.Color | null;
}

/** At the wheel of the car you drive; never out walking. */
const DRIVER = 'you';
/** Smaller than this, they're children. */
export const CHILD = 0.8;
/** A garment that changes colour is kept as its shading only, 1 for this much brighter than its colour (as in `tools/people/lighten.mjs`). */
const TINT_ROOM = 1.25;

let town: Person[] = [];
let loading: Promise<void> | null = null;
/** Everyone in `town` who dresses differently in the cold, by name, once they've downloaded. */
let wrappedUp = new Map<string, Person>();
let wrapping: Promise<void> | null = null;
let cold = false;

/** Downloads the people. Until they've come (or if they can't) `buildPeople` gives plain stand-ins. */
export function loadPeople(): Promise<void> {
  loading ??= download(PEOPLE_URL).then(usePeople);
  return loading;
}

async function download(url: string): Promise<Person[]> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  return peopleFrom((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene);
}

/** Whether people wrap up to go out: all winter, and whenever there's snow. */
export function wrapUpFor(season: Season, snow: boolean): boolean {
  return season === 'winter' || snow;
}

/** Has everyone outdoors wrap up (or not): see `outdoors`. Done once their winter clothes have downloaded; if they can't, they wear what they have. */
export async function wrapUp(isCold: boolean): Promise<void> {
  cold = isCold;
  if (!cold) return;
  wrapping ??= download(WINTER_PEOPLE_URL).then(useWinterClothes);
  await wrapping;
}

/** Gives people these clothes for the cold, each to whoever has the same name. */
export function useWinterClothes(people: Person[]): void {
  wrappedUp = new Map(people.map((p) => [p.name, p]));
}

/** Fills the town with these people. */
export function usePeople(people: Person[]): void {
  town = people;
}

/** What the file says of a person's joints, in metres: the left shoulder's place, and the hips' and knees'. */
interface Joints { hipY: number; hipX: number; kneeY: number; shoulder: [number, number, number]; height: number; garment?: string }

/** Everyone in the downloaded file, in its order: objects named `<person>_<detail>`. */
export function peopleFrom(root: THREE.Object3D): Person[] {
  const people = new Map<string, Person>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const [name, detail] = o.name.split('_') as [string, Detail];
    const joints = o.userData as Joints;
    const person = people.get(name) ?? { name, height: joints.height, garment: joints.garment ? new THREE.Color(joints.garment) : null, shapes: {} as Person['shapes'] };
    person.shapes[detail] = unpack(o.geometry, o.scale.x, joints);
    people.set(name, person);
  });
  return [...people.values()].filter((p) => DETAILS.every((d) => p.shapes[d]));
}

/** A shape as the file packs it, with its corners' colours and limbs written out for the shaders. */
function unpack(packed: THREE.BufferGeometry, scale: number, joints: Joints): THREE.BufferGeometry {
  const from = packed.getAttribute('position'), painted = packed.getAttribute('_painted'), moves = packed.getAttribute('_moves'), count = from.count;
  const position = new Float32Array(count * 3), color = new Float32Array(count * 3), paint = new Float32Array(count), limb = new Float32Array(count * 4), give = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    position.set([from.getX(i) * scale, from.getY(i) * scale, from.getZ(i) * scale], i * 3);
    const garment = painted.getW(i) > 0.5, room = garment ? TINT_ROOM : 1;
    c.setRGB(painted.getX(i) * room, painted.getY(i) * room, painted.getZ(i) * room, THREE.SRGBColorSpace).toArray(color, i * 3);
    paint[i] = garment ? 1 : 0;
    const kind = moves.getX(i), side = kind % 2 === 1 ? 1 : -1;
    if (kind === LIMB.leftArm || kind === LIMB.rightArm) limb.set([side * joints.shoulder[0], joints.shoulder[1], joints.shoulder[2], kind], i * 4);
    else if (kind === LIMB.leftShin || kind === LIMB.rightShin) limb.set([side * joints.hipX, joints.kneeY, 0, kind + joints.hipY - joints.kneeY], i * 4);
    else if (kind !== LIMB.body) limb.set([side * joints.hipX, joints.hipY, 0, kind], i * 4);
    else if (moves.getW(i)) limb.set([0, joints.hipY, joints.kneeY, 0], i * 4);
    give.set([moves.getY(i) / 255, moves.getZ(i) / 255, moves.getW(i) / 255], i * 3);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('normal', packed.getAttribute('normal'));
  shape.setAttribute('color', new THREE.BufferAttribute(color, 3));
  shape.setAttribute('paint', new THREE.BufferAttribute(paint, 1));
  shape.setAttribute('limb', new THREE.BufferAttribute(limb, 4));
  shape.setAttribute('give', new THREE.BufferAttribute(give, 3));
  shape.setIndex(packed.index);
  shape.computeBoundingBox();
  return shape;
}

/** Everyone who's out and about (not the driver of your car). */
export function townspeople(): readonly Person[] {
  const out = town.filter((p) => p.name !== DRIVER);
  return out.length ? out : [STAND_IN];
}

/** The same people in the same order, dressed for today's weather (see `wrapUp`). */
export function outdoors(): readonly Person[] {
  return cold && wrappedUp.size ? townspeople().map((p) => wrappedUp.get(p.name) ?? p) : townspeople();
}

/** Who drives the car you're in. */
export function driverOfYours(): Person {
  return town.find((p) => p.name === DRIVER) ?? townspeople()[0];
}

/**
 * The town's walkers, one geometry each. Every call gives new geometries, to add their own
 * per-person numbers to, over the same shared corners: don't change those. Those out of doors are `outdoors()`.
 */
export function buildPeople(detail: Detail = 'close', people = townspeople()): THREE.BufferGeometry[] {
  return people.map((person) => sharing(person, detail));
}

function sharing(person: Person, detail: Detail): THREE.BufferGeometry {
  const look = person.shapes[detail], mine = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(look.attributes)) mine.setAttribute(name, attribute);
  mine.setIndex(look.index);
  mine.boundingBox = look.boundingBox!.clone();
  mine.userData.height = person.height;
  return mine;
}

/** One person on their own, to draw without `paintByInstance`: every garment in its own colour. */
export function dressed(person: Person, detail: Detail = 'close'): THREE.BufferGeometry {
  const mine = sharing(person, detail);
  if (!person.garment) return mine;
  const color = mine.getAttribute('color').clone(), paint = mine.getAttribute('paint'), { r, g, b } = person.garment;
  for (let i = 0; i < color.count; i++) if (paint.getX(i)) color.setXYZ(i, color.getX(i) * r, color.getY(i) * g, color.getZ(i) * b);
  return mine.setAttribute('color', color);
}

/** A plain figure, for before the people have downloaded. */
const STAND_IN: Person = (() => {
  const shape = new THREE.CapsuleGeometry(0.2, 1.2, 3, 8).translate(0, 0.8, 0), count = shape.getAttribute('position').count;
  shape.deleteAttribute('uv');
  for (const [name, size, value] of [['color', 3, 0.35], ['paint', 1, 1], ['limb', 4, 0], ['give', 3, 0]] as const) {
    shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size).fill(value), size));
  }
  shape.computeBoundingBox();
  return { name: 'stand-in', height: 1, garment: new THREE.Color('#9fb3c8'), shapes: { close: shape, near: shape, far: shape } };
})();

/** How far along their way a walker goes in one full stride (two steps), for a grown-up (metres). */
export const STRIDE = 1.2;

/**
 * The people's finish: smooth, soft shading, with the town's slightly richer colours. (The
 * buildings' brush strokes, `paintedFinish`, are laid flat facet by facet and fixed to the ground,
 * so on round shapes that walk they'd look faceted and crawl.)
 */
export function peopleFinish(material: THREE.MeshLambertMaterial): void {
  material.flatShading = false;
  patchShader(material, 'people-finish', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = max(vec3(0.0), mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 1.2));`);
  });
}

/**
 * Lets an instanced material walk each instance: corners with a `limb` (see `LIMB`) swing about
 * their joint by the instance's `stride` (its phase in radians, and how much it's walking, 0 to 1),
 * as far as their `give` says, so cloth and skin bend softly round the joints.
 * The legs swing from the hips and the knees bend as each foot comes forward; the arms swing the
 * other way; skirts and coat tails are pushed out by the legs under them; and the whole body bobs a
 * little, highest as the legs pass. Geometry without limbs should carry `limb` and `give` 0s; instances not walking, `stride` 0s.
 */
export function walkCycle(material: THREE.Material): void {
  patchShader(material, 'walk-cycle', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 limb;
attribute vec3 give;
attribute vec2 stride;
vec3 walkTurn(vec3 p, vec3 pivot, float a) {
  vec3 d = p - pivot;
  float c = cos(a), s = sin(a);
  return pivot + vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float walkKind = floor(limb.w + 0.001);
// How far the limb swings from its joint, and how far a shin bends at the knee first.
float walkSwing = 0.0;
float walkBend = 0.0;
if (walkKind > 0.5) {
  float side = mod(walkKind, 2.0) > 0.5 ? 1.0 : -1.0;
  // How far forward this side's leg is, -1 to 1.
  float forward = sin(stride.x) * side * stride.y;
  walkSwing = walkKind < 4.5 ? -0.42 * forward : 0.42 * forward;
  // The knee bends while this foot swings forward, then straightens to land.
  if (walkKind > 2.5 && walkKind < 4.5) walkBend = 0.8 * stride.y * max(0.0, cos(stride.x) * side);
  walkSwing *= give.x;
  walkBend *= give.y;
  // The way it faces turns with it, so the light stays true.
  objectNormal = walkTurn(objectNormal, vec3(0.0), walkSwing + walkBend);
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (walkKind > 0.5) {
  // (A shin's fraction is how far its hip is above the knee.)
  vec3 joint = limb.xyz + vec3(0.0, limb.w - walkKind, 0.0);
  transformed = walkTurn(walkTurn(transformed, limb.xyz, walkBend), joint, walkSwing);
} else if (give.z > 0.0) {
  // Hanging cloth (its limb holds the hips' and knees' heights): the leading leg pushes the front out, the trailing one the back.
  float reach = 0.34 * abs(sin(stride.x)) * max(0.0, limb.y - position.y);
  if (position.z < 0.0) reach += 0.5 * abs(cos(stride.x)) * max(0.0, limb.z - position.y);
  transformed.z += give.z * stride.y * reach * clamp(position.z * 9.0, -1.0, 1.0);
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
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float gestureKind = floor(limb.w + 0.001);
float gestureTurn = gestureKind > 4.5 ? -(gestureKind < 5.5 ? gesture.x : gesture.y) * give.x : 0.0;
objectNormal = walkTurn(objectNormal, vec3(0.0), gestureTurn);`)
      .replace('#include <project_vertex>', `if (gestureKind > 4.5) transformed = walkTurn(transformed, limb.xyz, gestureTurn);
#include <project_vertex>`);
  });
}

/**
 * Lets an instanced material bend each instance's elbows, and sit them down (after `walkCycle` and
 * before `gestureArms`): the instance's `bend` is how far the left and right forearms fold up
 * (radians), and how far they've sat (0 to 1, thighs straight out and shins straight down).
 */
export function bendJoints(material: THREE.Material, elbow: number): void {
  patchShader(material, 'bend-joints', (shader) => {
    const down = elbow.toFixed(3);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 bend;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float bendKind = floor(limb.w + 0.001);
float elbowTurn = bendKind > 4.5 ? -(bendKind < 5.5 ? bend.x : bend.y) * smoothstep(${down} - 0.05, ${down} + 0.05, (limb.y - position.y) / limb.y) : 0.0;
float sitTurn = bendKind > 0.5 && bendKind < 4.5 ? -1.5 * bend.z * give.x : 0.0;
float kneeTurn = bendKind > 2.5 && bendKind < 4.5 ? 1.5 * bend.z * give.y : 0.0;
objectNormal = walkTurn(objectNormal, vec3(0.0), elbowTurn + sitTurn + kneeTurn);`)
      .replace('#include <project_vertex>', `if (bendKind > 4.5) transformed = walkTurn(transformed, vec3(0.0, limb.y * (1.0 - ${down}), limb.z), elbowTurn);
else if (bendKind > 0.5) transformed = walkTurn(walkTurn(transformed, limb.xyz, kneeTurn), limb.xyz + vec3(0.0, limb.w - bendKind, 0.0), sitTurn);
#include <project_vertex>`);
  });
}
