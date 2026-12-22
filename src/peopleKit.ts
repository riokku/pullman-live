import * as THREE from 'three';
import { seededRandom } from './random';
import { patchShader } from './shaderPatch';
import { along, ringPoint, Sculpture, shade, tint, type Point, type Ring } from './peopleShapes';

/**
 * The storybook people (docs/storybook-style.md: stocky, heads about 1/5 of their height, big
 * hands and feet, broad shoulders, one bold colour shape for each piece of clothing), built in code
 * like the cars (decision 0028). Each look is one geometry, standing at the origin with its feet on
 * the ground and facing +z, about 1.65 m tall (children smaller), drawn closely or simply for far
 * off (decision 0191; the soft shapes are in `peopleShapes.ts`). Its corners carry:
 *
 * - `color`: the clothes, skin and hair, with the painted light (warm on top, cool underneath);
 * - `normal`: smooth, so they look soft and round, not faceted (see `peopleFinish`);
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
/** The head's middle, and how far it reaches each way: about 1/4.7 of their height with the hair. */
const HEAD_Y = 1.435;
const HEAD = { x: 0.168, y: 0.172, z: 0.166 };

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
const EYES = '#1c1412';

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

/** How closely a person is drawn: `near` to look at close up, `far` a simple stand-in from across the street. */
export type Detail = 'near' | 'far';

/** One person's shape, as described in the file's opening comment. */
export function buildPerson(spec: PersonSpec, detail: Detail = 'near'): THREE.BufferGeometry {
  return new PersonParts(spec, detail === 'near').build();
}

/** Looks already built, by their place in `peopleSpecs`: the walkers, the groups and the passengers share them. */
const built: Record<Detail, THREE.BufferGeometry[]> = { near: [], far: [] };

/**
 * The town's walkers, one geometry each. Every call gives new geometries, to add their own
 * per-person numbers to, over the same shared corners: don't change those.
 */
export function buildPeople(count = PEOPLE_LOOKS, detail: Detail = 'near'): THREE.BufferGeometry[] {
  return peopleSpecs(count).map((spec, i) => {
    const look = built[detail][i] ??= buildPerson(spec, detail);
    const mine = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(look.attributes)) mine.setAttribute(name, attribute);
    mine.setIndex(look.index);
    mine.boundingBox = look.boundingBox!.clone();
    mine.userData.height = look.userData.height;
    return mine;
  });
}

/** How far the hair of each style stands off the head (metres). */
const HAIR_DEPTH: Record<HairStyle, number> = { short: 0.024, crop: 0.011, bob: 0.032, long: 0.034, bun: 0.016, ponytail: 0.016, curly: 0.058, bald: 0.014 };
/**
 * Where each hairstyle ends, going round from the middle of the face (0°) to the back (180°), in
 * degrees down from the crown. (90 is level with the eyes; past 95 the hair hangs straight down.)
 */
const HAIR_ENDS: Record<HairStyle, readonly (readonly [number, number])[]> = {
  short: [[0, 56], [40, 60], [58, 84], [72, 90], [84, 78], [105, 92], [130, 114], [180, 120]],
  crop: [[0, 52], [42, 54], [58, 76], [72, 80], [86, 74], [110, 92], [180, 112]],
  bob: [[0, 64], [30, 66], [44, 88], [56, 148], [90, 156], [180, 160]],
  long: [[0, 46], [28, 62], [44, 92], [56, 152], [95, 164], [122, 208], [180, 214]],
  bun: [[0, 50], [40, 56], [60, 78], [84, 78], [110, 98], [180, 114]],
  ponytail: [[0, 52], [40, 58], [60, 80], [84, 78], [110, 98], [180, 114]],
  curly: [[0, 56], [36, 62], [54, 98], [75, 112], [130, 124], [180, 130]],
  bald: [[0, 82], [85, 82], [100, 96], [125, 108], [180, 116]],
};
/** Where the columns of a head of hair stand (degrees round): closest where it frames the face. */
const HAIR_COLUMNS = [0, 22, 42, 57, 74, 95, 125, 155, 180, 205, 235, 265, 286, 303, 318, 338];
/** Under a hat, hair stays this close to the head (metres). */
const UNDER_HAT = 0.012;
/** How far a hat stands off the head. */
const HAT_DEPTH = 0.034;
/** A child's head is this much bigger for their size. */
const CHILD_HEAD = 1.14;
const RADIANS = Math.PI / 180;

/** Builds one person, piece by piece, for a grown-up's size; `Sculpture.finish` scales it. */
class PersonParts {
  private readonly art = new Sculpture(TALL);
  private readonly shoulderX: number;
  /** The body's outline from the neck to the hem, for laying collars, pockets and straps on it. */
  private body: Ring[] = [];

  constructor(private readonly spec: PersonSpec, private readonly near: boolean) {
    this.shoulderX = 0.195 * spec.build + 0.04;
  }

  build(): THREE.BufferGeometry {
    const s = this.spec;
    for (const side of [1, -1]) {
      this.addLeg(side);
      this.addArm(side);
    }
    this.art.movesWith(LIMB.body);
    this.addBody();
    this.addHead();
    const look = this.art.finish(s.height);
    // For the walkers: a taller person's stride is longer.
    look.userData.height = s.height;
    return look;
  }

  private addLeg(side: number): void {
    const s = this.spec, x = side * HIP_X, art = this.art, left = side > 0;
    const trousers = s.bottom === 'jeans', skin = s.skin;
    const thighColour = s.bottom === 'skirt' ? skin : s.bottomColour;
    art.movesWith(left ? LIMB.leftThigh : LIMB.rightThigh, [x, HIP_Y, 0]);
    // The thigh, with a round end inside the knee; shorts stop above it with a turned-up hem.
    const thigh: Ring[] = [
      { x, y: 0.7, rx: 0.088, rz: 0.094, colour: thighColour },
      { x, y: 0.52, rx: 0.084, rz: 0.09, colour: thighColour },
    ];
    if (s.bottom === 'shorts') {
      thigh.push(
        { x, y: 0.41, rx: 0.094, rz: 0.1, colour: thighColour }, { x, y: 0.41, rx: 0.094, rz: 0.1, colour: thighColour, shade: 0.82 },
        { x, y: 0.385, rx: 0.094, rz: 0.1, colour: thighColour, shade: 0.78 }, { x, y: 0.39, rx: 0.06, rz: 0.064, colour: skin, shade: 0.7 },
      );
    }
    const knee = trousers ? s.bottomColour : skin;
    if (this.near) thigh.push({ x, y: 0.34, rx: 0.068, rz: 0.073, colour: knee }, { x, y: 0.3, rx: 0.045, rz: 0.048, colour: knee });
    else thigh.push({ x, y: 0.31, rx: 0.066, rz: 0.07, colour: knee });
    art.tube(this.near ? thigh : s.bottom === 'shorts' ? [thigh[0], thigh[2], { ...thigh[2], colour: skin }, thigh[thigh.length - 1]] : [thigh[0], thigh[thigh.length - 1]], { sides: this.near ? 7 : 4, open: 'top' });

    // The shin's joint is the knee; the walk cycle finds the hip above it (see `walkCycle`).
    art.movesWith((left ? LIMB.leftShin : LIMB.rightShin) + (HIP_Y - KNEE_Y), [x, KNEE_Y, 0]);
    if (!this.near) {
      art.tube([{ x, y: 0.35, rx: 0.068, rz: 0.072, colour: knee }, { x, y: 0.07, rx: 0.07, rz: 0.075, colour: knee, shade: 0.92 }], { sides: 4, open: 'both' });
      art.tube([{ x, y: 0.1, rx: 0.075, rz: 0.1, z: 0.01, colour: s.shoes }, { x, y: 0, rx: 0.1, rz: 0.17, z: 0.05, colour: s.shoes, shade: 0.9 }], { sides: 4, square: 3 });
      return;
    }
    const shin: Ring[] = [
      { x, y: 0.4, rx: 0.045, rz: 0.048, colour: knee },
      { x, y: 0.365, rx: 0.0705, rz: 0.0755, colour: knee },
    ];
    if (trousers) {
      shin.push(
        { x, y: 0.12, rx: 0.076, rz: 0.082, colour: knee, shade: 0.95 },
        { x, y: 0.12, rx: 0.076, rz: 0.082, colour: knee, shade: 1.16 }, { x, y: 0.083, rx: 0.08, rz: 0.094, z: 0.01, colour: knee, shade: 1.08 },
        { x, y: 0.09, rx: 0.05, rz: 0.055, colour: knee, shade: 0.5 },
      );
    } else {
      // Bare calves over a turned-down sock.
      const sock = shade('#f2efe8', 0.94);
      shin.push(
        { x, y: 0.26, rx: 0.069, rz: 0.076, z: -0.008, colour: skin }, { x, y: 0.17, rx: 0.052, rz: 0.056, colour: skin, shade: 0.94 },
        { x, y: 0.17, rx: 0.06, rz: 0.064, colour: sock }, { x, y: 0.1, rx: 0.056, rz: 0.06, colour: sock, shade: 0.9 },
      );
    }
    art.tube(shin, { sides: 7, open: 'both' });
    // A big round-toed shoe on a pale sole.
    const pale = s.shoes === '#f4f1ea' ? '#c9c4b8' : '#efe9dc';
    art.tube([
      { x, y: 0.118, rx: 0.058, rz: 0.064, z: -0.005, colour: s.shoes, shade: 0.8 },
      { x, y: 0.09, rx: 0.068, rz: 0.09, z: 0.012, colour: s.shoes, shade: 1.08 },
      { x, y: 0.06, rx: 0.081, rz: 0.144, z: 0.048, colour: s.shoes },
      { x, y: 0.028, rx: 0.085, rz: 0.158, z: 0.052, colour: s.shoes, shade: 0.92 },
      { x, y: 0.028, rx: 0.085, rz: 0.158, z: 0.052, colour: pale },
      { x, y: 0, rx: 0.086, rz: 0.158, z: 0.052, colour: pale, shade: 0.85 },
    ], { sides: 8, square: 2.3, open: 'bottom' });
  }

  private addArm(side: number): void {
    const s = this.spec, art = this.art, x = side * this.shoulderX;
    const bare = s.top === 'tee' || s.top === 'dress';
    const cloth = s.topColour, skin = s.skin;
    const thick = s.top === 'coat' || s.top === 'jacket' || s.top === 'hoodie' ? 1.1 : s.top === 'sweater' ? 1.06 : 1;
    // Hangs a touch out from the body, bent a little at the elbow.
    const swing = s.top === 'coat' || s.bottom === 'skirt' ? 0.062 : 0.042;
    const at = (y: number) => ({ x: x + side * (y > SHOULDER_Y ? (SHOULDER_Y - y) * 0.7 : swing * (SHOULDER_Y - y) / 0.5), z: y > 0.95 ? -0.01 : (0.95 - y) * 0.16 - 0.01 });
    const ring = (y: number, r: number, colour: string, by = 1): Ring => ({ y, rx: r, rz: r * 1.06, ...at(y), colour, shade: by });
    art.movesWith(side > 0 ? LIMB.leftArm : LIMB.rightArm, [x, SHOULDER_Y, 0]);
    if (!this.near) {
      const cuff = bare ? 1.01 : 0.79;
      art.tube([ring(1.21, 0.045, cloth), ring(1.12, 0.075, cloth), ring(cuff, 0.062, cloth), ring(cuff, 0.062, skin), ring(0.64, 0.045, skin)], { sides: 4 });
      return;
    }
    const arm: Ring[] = [ring(1.222, 0.03, cloth, 1.03), ring(1.2, 0.057 * thick, cloth, 1.03), ring(1.14, 0.074 * thick, cloth)];
    if (bare) {
      // A short sleeve, standing off the arm; a bare forearm.
      const hem = s.top === 'dress' ? 1.06 : 1.0;
      arm.push(
        ring(hem + 0.025, 0.078, cloth), ring(hem + 0.025, 0.078, cloth, 0.82), ring(hem, 0.079, cloth, 0.82), ring(hem + 0.004, 0.054, skin, 0.78),
        ring(0.9, 0.054, skin), ring(0.76, 0.039, skin),
      );
    } else {
      arm.push(
        ring(1.05, 0.071 * thick, cloth), ring(0.945, 0.064 * thick, cloth, 0.86), ring(0.87, 0.063 * thick, cloth, 1.02),
        ring(0.81, 0.06 * thick, cloth, 0.95), ring(0.81, 0.061 * thick, cloth, 0.8), ring(0.772, 0.056 * thick, cloth, 0.78), ring(0.776, 0.036, skin, 0.7),
      );
    }
    art.tube(arm, { sides: 7, open: 'bottom' });
    // A big soft hand, palm to the body, and a thumb in front.
    const hand = (y: number, rx: number, rz: number, by = 1): Ring => ({ y, rx, rz, ...at(y), colour: skin, shade: by });
    art.tube([hand(0.785, 0.036, 0.04), hand(0.725, 0.042, 0.058), hand(0.668, 0.04, 0.057), hand(0.63, 0.021, 0.03, 0.94)], { sides: 6, open: 'top' });
    const thumb = at(0.72);
    art.tube([
      { y: 0.752, rx: 0.016, rz: 0.018, x: thumb.x - side * 0.012, z: thumb.z + 0.045, colour: skin },
      { y: 0.7, rx: 0.018, rz: 0.019, x: thumb.x - side * 0.016, z: thumb.z + 0.068, colour: skin, shade: 1.03 },
    ], { sides: 4 });
  }

  /** The body: hips, a skirt over them, and the top, with its collar, pockets and folds; then what they carry. */
  private addBody(): void {
    const s = this.spec, w = s.build, art = this.art, near = this.near, sides = near ? 12 : 6;
    const cloth = s.topColour, thick = s.top === 'coat' || s.top === 'hoodie' ? 1.05 : 1;
    const ring = (y: number, rx: number, rz: number, by = 1, colour = cloth): Ring => ({ y, rx: rx * w * thick, rz: rz * w * thick, colour, shade: by });
    // Hips (hidden by a dress or a coat).
    if (near && s.top !== 'dress' && s.top !== 'coat') {
      const colour = s.bottom === 'skirt' ? shade(s.bottomColour, 0.8) : s.bottomColour;
      art.tube([ring(0.72, 0.182, 0.1, 1, colour), ring(0.645, 0.175, 0.088, 1, colour), ring(0.61, 0.09, 0.04, 0.85, colour)], { sides: 8, open: 'top' });
    }
    // Rounded shoulders sloping from the neck, a full chest, and a waist.
    const shoulders = [ring(1.234, 0.09, 0.078, 1.04), ring(1.198, 0.175, 0.112, 1.04), ring(1.15, 0.206, 0.13, 1.02), ring(1.06, 0.214, 0.142)];
    let hem: Ring[];
    if (s.top === 'dress') hem = [ring(0.93, 0.186, 0.124, 0.95), ring(0.9, 0.182, 0.122, 0.84), ring(0.87, 0.186, 0.124, 0.84), ring(0.87, 0.186, 0.124, 0.98)];
    else if (s.top === 'coat') {
      hem = [ring(0.93, 0.208, 0.136, 0.95), ring(0.9, 0.206, 0.136, 0.82), ring(0.865, 0.208, 0.138, 0.82), ring(0.865, 0.208, 0.138),
        ring(0.68, 0.224, 0.158), ring(0.5, 0.25, 0.184, 0.92), ring(0.5, 0.25, 0.184, 0.78), ring(0.468, 0.252, 0.186, 0.76), ring(0.48, 0.16, 0.12, 0.45)];
    } else if (s.bottom === 'skirt') hem = [ring(0.88, 0.194, 0.132, 0.95), ring(0.72, 0.176, 0.118, 0.85)]; // tucked in
    else {
      // A band at the hem: ribbed on a sweater or hoodie, a stitched edge otherwise.
      const ribbed = s.top === 'sweater' || s.top === 'hoodie';
      hem = [ring(0.88, 0.194, 0.134, 0.95), ring(0.715, ribbed ? 0.216 : 0.206, ribbed ? 0.148 : 0.142, 1),
        ring(0.697, 0.203, 0.139, 0.8), ring(0.655, 0.203, 0.139, 0.78)];
    }
    this.body = [...shoulders, ...hem];
    const folds = (angle: number, r: number) => (r >= 4 ? { shade: 1 - 0.07 * Math.max(0, Math.sin(angle * 3 + 0.9 + r)) } : {});
    if (near) art.tube(this.body, { sides, square: 2.4, open: s.top === 'coat' ? 'top' : 'both', fold: folds });
    else {
      const last = s.top === 'coat' ? ring(0.47, 0.25, 0.184, 0.85) : s.bottom === 'skirt' ? ring(0.86, 0.186, 0.124) : ring(0.66, 0.21, 0.139, 0.9);
      const seat = s.top === 'coat' || s.bottom === 'skirt' ? [] : [ring(0.66, 0.2, 0.13, 1, s.bottomColour), ring(0.58, 0.18, 0.115, 0.9, s.bottomColour)];
      art.tube([shoulders[0], shoulders[1], shoulders[3], last, ...seat], { sides, square: 2.4, open: 'top' });
      if (s.top === 'jacket') this.patch(-22, 22, [1.2, 1.06, 0.67], 2, 0.03, s.trim);
    }
    if (s.bottom === 'skirt' && s.top !== 'coat') this.addSkirt();
    if (near) this.addTrimmings();
    this.addScarf();
    this.addPack();
  }

  /** A skirt (or a dress's), flaring from the waist in soft pleats. */
  private addSkirt(): void {
    const s = this.spec, w = s.build, near = this.near;
    const colour = s.top === 'dress' ? s.topColour : s.bottomColour;
    const ring = (y: number, rx: number, rz: number, by = 1): Ring => ({ y, rx: rx * w, rz: rz * w, colour, shade: by });
    if (!near) {
      this.art.tube([ring(0.87, 0.186, 0.126), ring(0.44, 0.285, 0.25, 0.92)], { sides: 6 });
      return;
    }
    const top = s.top === 'dress' ? 0.872 : 0.765;
    const pleat = (angle: number, r: number) => {
      const out = r === 0 ? 0 : Math.cos(angle * 8);
      return { wide: 1 + 0.035 * out, shade: 1 + 0.07 * out };
    };
    this.art.tube([
      ring(top, s.top === 'dress' ? 0.186 : 0.197, s.top === 'dress' ? 0.124 : 0.137, 0.9), ring(0.66, 0.225, 0.17), ring(0.475, 0.275, 0.236),
      ring(0.475, 0.275, 0.236, 0.82), ring(0.44, 0.282, 0.243, 0.8), ring(0.47, 0.17, 0.14, 0.45),
    ], { sides: 16, open: 'top', fold: pleat });
  }

  /** A point on the body's front or back at a height and an angle (degrees round), `off` its surface, and the way it faces. */
  private onBody(y: number, degrees: number, off: number): { at: Point; out: Point } {
    let i = 1;
    while (i < this.body.length - 1 && this.body[i].y > y) i++;
    const a = this.body[i - 1], b = this.body[i];
    const t = a.y === b.y ? 0 : THREE.MathUtils.clamp((a.y - y) / (a.y - b.y), 0, 1);
    const rx = a.rx + (b.rx - a.rx) * t, rz = a.rz + (b.rz - a.rz) * t;
    const angle = degrees * RADIANS;
    const at = ringPoint({ y, rx: rx + off, rz: rz + off }, angle, 2.4);
    // (Up a little where the body slopes in to the neck.)
    const slope = a.y === b.y ? 0 : THREE.MathUtils.clamp((b.rx - a.rx) / (a.y - b.y), 0, 3);
    return { at, out: { x: Math.sin(angle) * rz, y: slope * rz, z: Math.cos(angle) * rx } };
  }

  /** A ribbon laid on the body through these heights and angles. */
  private strip(path: readonly (readonly [number, number])[], wide: number, off: number, colour: string): void {
    this.art.ribbon(path.map(([y, degrees]) => ({ ...this.onBody(y, degrees, off), wide })), colour);
  }

  /** A patch laid on the body's front between two angles, down through these heights. */
  private patch(from: number, to: number, heights: readonly number[], columns: number, off: number, colour: string, by: (row: number) => number = () => 1): void {
    this.art.sheet(heights.length, columns, false,
      (r, c) => this.onBody(heights[r], from + ((to - from) * c) / (columns - 1), off).at, (r) => tint(colour, by(r)));
  }

  /** Collars, buttons, pockets and hoods: what makes each top itself. */
  private addTrimmings(): void {
    const s = this.spec, art = this.art, cloth = s.topColour;
    const collar = (y: number, rx: number, rz: number, colour: string, by = 1, z = 0): Ring => ({ y, rx, rz, z, colour, shade: by });
    switch (s.top) {
      case 'tee':
        art.tube([collar(1.243, 0.078, 0.074, cloth, 0.82), collar(1.222, 0.1, 0.092, cloth, 0.8)], { sides: 10, open: 'both' });
        return;
      case 'dress': {
        // A little round pale collar, open at the front.
        for (const side of [1, -1]) {
          this.art.sheet(2, 5, false, (r, c) => {
            const angle = (side > 0 ? 6 + c * 24 : -102 + c * 24) * RADIANS;
            return r === 0 ? { x: Math.sin(angle) * 0.074, y: 1.26, z: Math.cos(angle) * 0.072 } : { x: Math.sin(angle) * 0.132, y: 1.233, z: Math.cos(angle) * 0.118 };
          }, () => tint(s.trim === '#2b2b30' ? '#f2efe8' : s.trim));
        }
        return;
      }
      case 'sweater':
        // A thick rolled neck.
        art.tube([collar(1.268, 0.078, 0.076, cloth, 0.94), collar(1.258, 0.095, 0.092, cloth, 1.05), collar(1.232, 0.1, 0.096, cloth, 0.92), collar(1.215, 0.09, 0.086, cloth, 0.8)], { sides: 10, open: 'both' });
        return;
      case 'hoodie':
        // The hood, lying soft behind the neck; a front pocket and two pale cords.
        art.tube([
          collar(1.288, 0.1, 0.09, cloth, 0.86, -0.035), collar(1.283, 0.135, 0.12, cloth, 1.05, -0.05), collar(1.235, 0.15, 0.135, cloth, 0.98, -0.055),
          collar(1.175, 0.12, 0.11, cloth, 0.86, -0.055), collar(1.13, 0.06, 0.05, cloth, 0.8, -0.075),
        ], { sides: 10, open: 'both' });
        this.patch(-40, 40, [0.87, 0.845, 0.73], 5, 0.013, cloth, (r) => (r === 0 ? 0.72 : 0.88));
        for (const side of [1, -1]) this.strip([[1.19, side * 17], [1.12, side * 15], [1.05, side * 15]], 0.014, 0.012, s.trim === '#2b2b30' ? '#f2efe8' : s.trim);
        return;
      case 'jacket':
        // Worn open over a shirt, with turned-back lapels.
        art.tube([collar(1.262, 0.082, 0.08, cloth, 0.8), collar(1.25, 0.1, 0.096, cloth, 1.02), collar(1.212, 0.112, 0.104, cloth, 0.86)], { sides: 10, open: 'both' });
        this.patch(-19, 19, [1.222, 1.198, 1.15, 1.06, 0.88, 0.715, 0.655], 3, 0.007, s.trim, (r) => 1 - r * 0.025);
        for (const side of [1, -1]) {
          this.strip([[1.215, side * 27], [1.19, side * 27], [1.13, side * 27], [1.03, side * 22], [0.93, side * 19]], 0.05, 0.016, shade(cloth, 1.12));
          this.strip([[0.94, side * 20], [0.8, side * 20], [0.658, side * 20]], 0.022, 0.013, shade(cloth, 0.78));
          this.strip([[0.83, side * 46], [0.76, side * 52]], 0.014, 0.008, shade(cloth, 0.68));
        }
        return;
      case 'coat':
        // Broad lapels, a front edge, two rows of buttons and pocket flaps.
        art.tube([collar(1.274, 0.084, 0.082, cloth, 0.8), collar(1.262, 0.104, 0.1, cloth, 1.04), collar(1.212, 0.122, 0.112, cloth, 0.86)], { sides: 10, open: 'both' });
        for (const side of [1, -1]) {
          this.strip([[1.215, side * 26], [1.19, side * 26], [1.13, side * 25], [1.05, side * 15], [0.985, side * 5]], 0.062, 0.014, shade(cloth, 1.14));
          this.patch(side > 0 ? 34 : -58, side > 0 ? 58 : -34, [0.8, 0.755], 3, 0.012, cloth, () => 0.8);
          for (const y of [0.955, 0.8, 0.66]) this.button(y, side * 11 * (y < 0.7 ? 0.92 : 1), s.trim);
        }
        this.strip([[0.985, 2], [0.8, 2], [0.65, 2], [0.475, 2]], 0.014, 0.006, shade(cloth, 0.72));
        return;
    }
  }

  private button(y: number, degrees: number, colour: string): void {
    const { at, out } = this.onBody(y, degrees, 0.012);
    const n = new THREE.Vector3(out.x, out.y, out.z).normalize();
    const edge = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2, u = Math.cos(a) * 0.019;
      return { x: at.x + n.z * u - n.x * 0.004, y: at.y + Math.sin(a) * 0.019, z: at.z - n.x * u - n.z * 0.004 };
    });
    this.art.spot(at, edge, tint(colour, 1.08), tint(colour, 0.9));
  }

  /** A chunky scarf wound round the neck, one end hanging in front with a pale fringe. */
  private addScarf(): void {
    const s = this.spec;
    if (!s.extras.includes('scarf')) return;
    const ring = (y: number, r: number, by: number): Ring => ({ y, rx: r, rz: r * 0.96, z: 0.004, colour: s.carry, shade: by });
    if (!this.near) {
      this.art.tube([ring(1.28, 0.1, 1.05), ring(1.2, 0.13, 0.9)], { sides: 6, open: 'both' });
      return;
    }
    this.art.tube([ring(1.296, 0.086, 0.9), ring(1.284, 0.118, 1.1), ring(1.252, 0.128, 0.84), ring(1.236, 0.142, 1.06), ring(1.2, 0.138, 0.9), ring(1.182, 0.11, 0.75)], { sides: 12, open: 'both' });
    const end = (y: number, wide: number, colour: string, by = 1): Ring => {
      const { at } = this.onBody(y, 24, 0.03);
      return { x: at.x, z: at.z, y, rx: wide, rz: 0.017, colour, shade: by };
    };
    const fringe = shade(s.carry, 1.5);
    this.art.tube([end(1.21, 0.034, s.carry, 0.9), end(1.08, 0.046, s.carry), end(0.945, 0.05, s.carry), end(0.945, 0.05, fringe), end(0.9, 0.052, fringe, 0.92)], { sides: 6, square: 3 });
  }

  /** A backpack on two straps, or a satchel worn across. */
  private addPack(): void {
    const s = this.spec, w = s.build, art = this.art;
    const pack = s.extras.includes('backpack');
    if (!pack && !s.extras.includes('bag')) return;
    const box = (y: number, rx: number, rz: number, x: number, z: number, by = 1): Ring => ({ y, rx, rz, x, z, colour: s.carry, shade: by });
    if (pack) {
      const z = -0.13 * w - 0.075;
      if (!this.near) {
        art.tube([box(1.17, 0.12, 0.06, 0, z, 1.05), box(0.8, 0.16, 0.095, 0, z, 0.92)], { sides: 4, square: 4 });
        return;
      }
      art.tube([
        box(1.19, 0.07, 0.035, 0, z + 0.01, 1.1), box(1.172, 0.12, 0.066, 0, z, 1.1), box(1.1, 0.152, 0.088, 0, z),
        box(0.985, 0.158, 0.094, 0, z, 0.96), box(0.985, 0.158, 0.094, 0, z, 0.72), box(0.955, 0.16, 0.096, 0, z),
        box(0.83, 0.16, 0.096, 0, z, 0.94), box(0.785, 0.13, 0.072, 0, z, 0.8),
      ], { sides: 10, square: 3.4 });
      // A round front pocket, a tone darker.
      art.tube([box(0.945, 0.08, 0.025, 0, z - 0.085, 0.86), box(0.925, 0.112, 0.044, 0, z - 0.085, 0.84), box(0.84, 0.114, 0.046, 0, z - 0.085, 0.78), box(0.815, 0.09, 0.028, 0, z - 0.085, 0.66)], { sides: 6, square: 3 });
      // Straps, from the pack over each shoulder and down the front.
      for (const side of [1, -1]) {
        const x = side * 0.125 * w;
        const up = { x: 0, y: 1, z: 0 }, front = (y: number, degrees: number) => ({ ...this.onBody(y, side * degrees, 0.016), wide: 0.05 });
        art.ribbon([
          { at: { x: x * 0.9, y: 1.14, z: -0.155 * w }, out: { x: 0, y: 0.4, z: -1 }, wide: 0.05 },
          { at: { x, y: 1.224, z: -0.07 * w }, out: up, wide: 0.05 }, { at: { x, y: 1.236, z: 0.03 * w }, out: up, wide: 0.05 },
          front(1.19, 47), front(1.13, 41), front(1.0, 43), front(0.88, 58),
        ], shade(s.carry, 0.74));
      }
      return;
    }
    // The satchel sits on the right hip, a little behind the arm.
    const x = -(0.2 * w + 0.05), z = -0.1 * w - 0.03;
    if (!this.near) {
      art.tube([box(0.84, 0.05, 0.12, x, z), box(0.64, 0.055, 0.13, x, z, 0.9)], { sides: 4, square: 4 });
      return;
    }
    art.tube([
      box(0.862, 0.032, 0.1, x, z, 1.1), box(0.848, 0.05, 0.125, x, z, 1.08), box(0.755, 0.056, 0.132, x, z), box(0.755, 0.05, 0.126, x, z, 0.7),
      box(0.655, 0.05, 0.126, x, z, 0.82), box(0.635, 0.034, 0.105, x, z, 0.7),
    ], { sides: 10, square: 3.4 });
    const strap = shade(s.carry, 0.78);
    this.strip([[1.21, 88], [1.21, 66], [1.17, 42], [1.09, 18], [1.0, -4], [0.92, -28], [0.86, -58], [0.83, -84]], 0.042, 0.016, strap);
    this.strip([[0.84, -100], [0.93, -140], [1.02, -170], [1.11, 162], [1.17, 140], [1.21, 112], [1.21, 86]], 0.042, 0.016, strap);
  }

  /** A point on the head: `down` degrees from the crown and `round` degrees from the front, `off` its surface; past 95° it hangs straight down. */
  private onHead(down: number, round: number, off: number): Point {
    const d = Math.min(down, 95) * RADIANS, r = round * RADIANS;
    return {
      x: Math.sin(d) * Math.sin(r) * (HEAD.x + off),
      y: HEAD_Y + Math.cos(d) * (HEAD.y + off) - Math.max(0, down - 95) * RADIANS * HEAD.y,
      z: Math.sin(d) * Math.cos(r) * (HEAD.z + off),
    };
  }

  /** The same on the face itself, which narrows to the chin. */
  private onFace(down: number, round: number, off = 0): Point {
    const d = down * RADIANS, r = round * RADIANS, slim = chin(d);
    return {
      x: Math.sin(d) * Math.sin(r) * (HEAD.x * slim + off), y: HEAD_Y + Math.cos(d) * (HEAD.y + off), z: Math.sin(d) * Math.cos(r) * (HEAD.z * slim + off),
    };
  }

  private addHead(): void {
    const s = this.spec, art = this.art, near = this.near;
    art.tube([{ y: 1.31, rx: 0.062, rz: 0.062, colour: s.skin, shade: 0.8 }, { y: 1.2, rx: 0.07, rz: 0.068, colour: s.skin, shade: 0.86 }], { sides: near ? 8 : 4, open: 'both' });
    if (s.height < 0.8) {
      const neck = 1.25;
      art.reshape = (p) => ({ x: p.x * CHILD_HEAD, y: neck + (p.y - neck) * CHILD_HEAD, z: p.z * CHILD_HEAD });
    }
    // (Under hair or a hat the crown isn't drawn.)
    const bald = s.hairStyle === 'bald' && s.hat === 'none';
    const downs = near ? [...(bald ? [16] : []), 44, 70, 92, 112, 132, 150, 168] : [bald ? 20 : 45, 65, 110, 160];
    art.tube(downs.map((down): Ring => {
      const d = down * RADIANS;
      return { y: HEAD_Y + Math.cos(d) * HEAD.y, rx: Math.sin(d) * HEAD.x * chin(d), rz: Math.sin(d) * HEAD.z * chin(d), colour: s.skin, shade: down > 140 ? 0.93 : 1 };
    }), { sides: near ? 12 : 6, open: bald ? undefined : 'top' });
    if (near) this.addFace();
    this.addHair();
    this.addHat();
    art.reshape = null;
  }

  /** Two bright eyes, brows, warm cheeks, a button nose and a smile; ears, and glasses or a beard. */
  private addFace(): void {
    const s = this.spec, art = this.art;
    const oval = (down: number, round: number, high: number, wide: number, points: number, off: number) =>
      Array.from({ length: points }, (_, i) => {
        const a = (i / points) * Math.PI * 2;
        return this.onFace(down - Math.sin(a) * high, round + Math.cos(a) * wide, off);
      });
    const skin = tint(s.skin), blush = tint(s.skin).lerp(new THREE.Color('#e2604e'), 0.34);
    const dark = tint(s.skin, 0.42).lerp(new THREE.Color('#7a2a24'), 0.35);
    for (const side of [1, -1]) {
      art.spot(this.onFace(109, side * 38, 0.003), oval(109, side * 38, 10, 12, 7, 0.0015), blush, skin);
      art.spot(this.onFace(94, side * 22, 0.007), oval(94, side * 22, 8, 5.4, 8, 0.004), tint(EYES), tint(EYES));
      art.spot(this.onFace(91.2, side * 22 + 1.6, 0.0085), oval(91.2, side * 22 + 1.6, 2.2, 1.9, 4, 0.0085), tint('#fffaf0'), tint('#fffaf0'));
      // A brow, arched a little.
      const brow = [[80.5, 13], [77.5, 22], [80, 31]].map(([down, round], i) => {
        const at = this.onFace(down, side * round, 0.006);
        return { at, out: { x: at.x, y: at.y - HEAD_Y, z: at.z }, wide: i === 1 ? 0.013 : 0.008 };
      });
      art.ribbon(brow, shade(s.hair, 0.8));
      if (!COVERS_EARS.has(s.hairStyle)) {
        const ear = this.onFace(97, side * 92);
        art.ball({ ...ear, x: ear.x + side * 0.006 }, 0.02, 0.04, 0.03, shade(s.skin, 0.95), 4, 3);
      }
    }
    // The nose, a little rounder below.
    const nose = this.onFace(102, 0);
    art.tube([
      { y: nose.y + 0.022, rx: 0.01, rz: 0.008, z: nose.z + 0.001, colour: s.skin }, { y: nose.y, rx: 0.021, rz: 0.023, z: nose.z + 0.002, colour: s.skin, shade: 1.04 },
      { y: nose.y - 0.014, rx: 0.015, rz: 0.013, z: nose.z, colour: s.skin, shade: 0.86 },
    ], { sides: 5, open: 'top' });
    const bearded = s.extras.includes('beard');
    if (bearded) this.addBeard();
    const smile = [-15, -8, 0, 8, 15].map((round) => {
      const at = this.onFace(120 - (round / 15) ** 2 * 5, round, bearded ? 0.019 : 0.004);
      return { at, out: { x: at.x, y: at.y - HEAD_Y, z: at.z }, wide: Math.abs(round) === 15 ? 0.004 : 0.011 };
    });
    art.ribbon(smile, `#${dark.getHexString()}`);
    if (s.extras.includes('glasses')) this.addGlasses();
  }

  /** A soft beard from ear to ear, with a moustache over the smile. */
  private addBeard(): void {
    const s = this.spec, rounds = [-88, -66, -46, -26, -9, 9, 26, 46, 66, 88];
    this.art.sheet(5, rounds.length, false, (r, c) => {
      const a = Math.abs(rounds[c]);
      const from = along([[9, 111], [26, 114], [46, 118], [66, 108], [88, 88]], a), to = along([[9, 162], [66, 150], [88, 112]], a);
      return this.onFace(from + ((to - from) * r) / 4, rounds[c], r === 0 ? 0.002 : r === 4 ? 0.004 : 0.017);
    }, (r) => tint(s.hair, r === 1 ? 1.08 : 0.92));
  }

  private addGlasses(): void {
    const frame = tint('#3a2e2a');
    const points = 10, rings: Point[] = [];
    for (const side of [1, -1]) {
      this.art.sheet(points + 1, 2, false, (r, c) => {
        const a = (r / points) * Math.PI * 2, by = c === 0 ? 1.0 : 0.76;
        return this.onFace(94 - Math.sin(a) * 13.5 * by, side * 22 + Math.cos(a) * 14 * by, 0.014);
      }, () => frame);
      const hinge = this.onFace(91, side * 36, 0.014), ear = this.onFace(92, side * 88, 0.012), middle = this.onFace(91, side * 62, 0.014);
      const out = (p: Point) => ({ x: p.x, y: 0, z: p.z });
      this.art.ribbon([hinge, middle, ear].map((at) => ({ at, out: out(at), wide: 0.012 })), '#3a2e2a');
      rings.push(this.onFace(92, side * 9, 0.016));
    }
    this.art.ribbon(rings.map((at) => ({ at, out: { x: 0, y: 0, z: 1 }, wide: 0.012 })), '#3a2e2a');
  }

  /** The hair: one soft shape over the head, ending in its style's own line round the face and neck. */
  private addHair(): void {
    const s = this.spec, near = this.near, style = s.hairStyle, bald = style === 'bald';
    const hatted = s.hat !== 'none';
    // (A bald head has only a fringe of hair, from ear to ear round the back.)
    const all = near ? HAIR_COLUMNS : [0, 46, 90, 140, 220, 270, 314], columns = bald ? all.filter((c) => c > 80 && c < 280) : all;
    const rows = !near ? 3 : hatted || bald ? 4 : 5;
    const ends = HAIR_ENDS[style];
    const depth = HAIR_DEPTH[style] + (near ? 0 : 0.014); // (the simple head has flatter sides)
    this.art.sheet(rows, columns.length, !bald, (r, c) => {
      const round = columns[c], a = Math.min(round, 360 - round);
      let end = along(ends, a);
      // A side parting: swept lower on one side of the brow.
      if (style === 'short' && a < 50) end += round > 180 ? 5 : -5;
      // (Under a hat there's no need for the crown.)
      const start = bald ? Math.min(end - 4, along([[85, 78], [95, 72], [180, 78]], a)) : hatted ? 45 : 0;
      // The last row tucks in to the head, so the edge looks thick and soft.
      const last = r === rows - 1;
      // (Long hair takes more of its rows over the crown, where it curves.)
      const v = end > 140 && !bald && !hatted ? (near ? [0, 0.22, 0.46, 0.74, 1] : [0, 0.42, 1])[r] : r / (rows - 1);
      const down = start + (end - start) * (last ? 1 : v * 1.08);
      let off = last ? (end > 125 ? depth * 0.4 : 0) : depth;
      if (bald && r === 0) off = -0.004;
      if (hatted && !last) off = Math.min(off, UNDER_HAT + Math.max(0, down - 84) * 0.0018);
      // Curls bump in and out; other hair is fuller at the crown's sides.
      else if (style === 'curly' && !last) off += (r + c) % 2 ? 0.014 : -0.012;
      else if (style === 'short' && r > 0 && r < 4 && a < 60) off += 0.012;
      const p = this.onHead(down, round, off);
      // Long hair curves in at the ends.
      if (down > 130 && last) { p.x *= 0.95; p.z *= 0.95; }
      return p;
    }, (r, c) => tint(s.hair, (r === 1 || r === 2 ? 1.14 : r === rows - 1 ? 0.76 : 0.98) * (near && c % 2 ? 0.93 : 1.03)));
    if (style === 'bun' && !hatted) this.art.ball({ x: 0, y: HEAD_Y + 0.17, z: -0.1 }, 0.082, 0.074, 0.08, s.hair, near ? 9 : 5, near ? 5 : 2);
    if (style === 'ponytail') {
      const z = -HEAD.z, y = HEAD_Y;
      const lock = (up: number, back: number, r: number, by = 1, colour = s.hair): Ring => ({ y: y + up, z: z + back, rx: r, rz: r * 0.9, colour, shade: by });
      if (near) {
        this.art.tube([lock(0.075, -0.015, 0.03, 1, s.carry), lock(0.04, -0.045, 0.036, 0.9, s.carry), lock(0.036, -0.047, 0.042), lock(-0.03, -0.075, 0.062, 1.12), lock(-0.12, -0.08, 0.06), lock(-0.2, -0.06, 0.042, 0.92), lock(-0.255, -0.035, 0.014, 0.85)], { sides: 8 });
      } else this.art.tube([lock(0.07, -0.02, 0.03), lock(-0.05, -0.075, 0.06), lock(-0.25, -0.04, 0.02)], { sides: 4 });
    }
  }

  /** A knitted beanie with a turned-up band and a bobble, or a cap with a curved peak. */
  private addHat(): void {
    const s = this.spec, near = this.near;
    if (s.hat === 'none') return;
    const cap = s.hat === 'cap', sides = near ? 12 : 6, deep = !near ? HAT_DEPTH + 0.014 : cap ? HAT_DEPTH - 0.008 : HAT_DEPTH;
    // Worn a little back: lower at the nape than on the brow.
    const edge = (round: number) => (cap ? 70 : 72) - 8 * Math.cos(round * RADIANS);
    const round = (c: number) => (c / sides) * 360;
    const rows = near ? (cap ? 5 : 4) : 3;
    this.art.sheet(rows, sides, true, (r, c) => {
      const last = r === rows - 1, down = (edge(round(c)) * Math.min(1, r / (rows - (near ? 2 : 1))));
      return this.onHead(down, round(c), last && near ? 0.004 : deep + (cap ? (r === rows - 2 ? -0.004 : 0) : r > 2 ? 0 : 0.012));
    }, (r, c) => tint(s.hatColour, (r === rows - 1 && near ? 0.6 : 1.04) * (c % 2 ? 0.94 : 1.03)));
    if (cap) {
      const wide = [-46, -30, -10, 10, 30, 46];
      const peak = (r: number, c: number, y: number): Point => {
        const a = near ? wide[c] : [-46, 0, 46][c], root = this.onHead(edge(a), a, deep - 0.006);
        const reach = r * 0.13 * Math.cos((a * RADIANS) * 1.85);
        return { x: root.x * (1 + 0.06 * r), y: root.y - r * (0.024 + (a / 46) ** 2 * 0.02) + y, z: root.z + reach };
      };
      const across = near ? wide.length : 3;
      this.art.sheet(3, across, false, (r, c) => peak(r / 2, c, 0.012), (r) => tint(s.hatColour, r === 2 ? 0.86 : 0.8));
      if (near) {
        // (The underside, seen from below: the same the other way up.)
        this.art.sheet(2, across, false, (r, c) => peak(1 - r, c, r === 0 ? 0.004 : -0.004), () => tint(s.hatColour, 0.5));
        this.art.ball({ x: 0, y: HEAD_Y + HEAD.y + deep + 0.002, z: 0 }, 0.016, 0.01, 0.016, shade(s.hatColour, 0.8), 5, 2);
      }
      return;
    }
    if (!near) return;
    const band = shade(s.hatColour, 0.84);
    this.art.sheet(4, sides, true, (r, c) => {
      const a = round(c), down = edge(a) + [-15, -13, 4, 5][r];
      return this.onHead(down, a, [HAT_DEPTH, HAT_DEPTH + 0.017, HAT_DEPTH + 0.017, 0.006][r]);
    }, (r, c) => tint(band, (r === 3 ? 0.65 : 1) * (c % 2 ? 0.9 : 1.08)));
    this.art.ball({ x: 0, y: HEAD_Y + HEAD.y + 0.075, z: 0 }, 0.05, 0.046, 0.05, '#f2efe8', 7, 4);
  }
}

/** Hair that hides the ears. */
const COVERS_EARS: ReadonlySet<HairStyle> = new Set(['bob', 'long', 'curly']);

/** How much the head narrows below the cheeks (1 not at all), `down` radians from the crown. */
function chin(down: number): number {
  const low = Math.max(0, -Math.cos(down));
  return 1 + 0.03 * Math.sin(Math.min(1, low * 2.2) * Math.PI) - 0.1 * low * low;
}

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
  // The way it faces turns with it, so the light stays true.
  objectNormal = walkTurn(objectNormal, vec3(0.0), walkSwing + walkBend);
}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
if (walkKind > 0.5) {
  // (A shin's fraction is how far its hip is above the knee.)
  vec3 joint = limb.xyz + vec3(0.0, limb.w - walkKind, 0.0);
  transformed = walkTurn(walkTurn(transformed, limb.xyz, walkBend), joint, walkSwing);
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
float gestureTurn = gestureKind > 4.5 ? -(gestureKind < 5.5 ? gesture.x : gesture.y) : 0.0;
objectNormal = walkTurn(objectNormal, vec3(0.0), gestureTurn);`)
      .replace('#include <project_vertex>', `if (gestureKind > 4.5) transformed = walkTurn(transformed, limb.xyz, gestureTurn);
#include <project_vertex>`);
  });
}
