import * as THREE from 'three';
import type { MapRoad } from './data';
import { Part } from './drive/streetKit';
import { box } from './vehicleKit';
import { paintedFinish } from './storybook';
import { patchShader } from './shaderPatch';
import { NIGHT_UNIFORM, type OwnLamps } from './dayNight';
import { mainAt, MAIN, type StreetTree } from './streetTrees';
import type { Season } from './seasons';

/**
 * Downtown's lamp posts. The 2024 rebuild of Main Street put up black posts with frosted globes,
 * each with a banner and two hanging flower baskets. The aerial photo can't show where each one
 * stands (the posts are thin, and the south sidewalk is in shade), so they're spaced evenly along
 * both sidewalks, as in photos of the street. See docs/decisions/0036-downtown-lamp-posts.md.
 */

/** Where they run along Main: from Grand Avenue to Spring Street, by x (metres east). */
export const DOWNTOWN = { fromX: -368, toX: 10 } as const;
/** One every this many metres along each sidewalk; the south side's are halfway between the north side's. */
export const LAMP_SPACING = 24;
/** How far behind the curb's face a post stands (metres). */
export const LAMP_BEHIND_CURB = 0.8;
/** Keep clear of a crossing street by this much beyond its edge (metres). */
const CLEAR_OF_CROSSING = 2;
/** Keep at least this far from a street tree (metres). */
export const CLEAR_OF_TREES = 4;
/** The middle of the globe, above the sidewalk (metres). */
export const GLOBE_HEIGHT = 4.75;

/** Where a lamp post stands, and which way it faces: `heading` turns its banner (on its +z side) towards the street. */
export interface LampPlace {
  x: number;
  z: number;
  heading: number;
}

/** Where each lamp post stands along downtown Main, on both sidewalks, clear of crossing streets and the street trees. */
export function lampPlaces(roads: readonly MapRoad[], trees: readonly StreetTree[]): LampPlace[] {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  const crossing = roads.filter((r) => r.n !== MAIN && r.k !== 'path');
  const places: LampPlace[] = [];
  for (const side of [-1, 1]) {
    // -1 is the north sidewalk (towards smaller z), 1 the south.
    const start = DOWNTOWN.fromX + (side < 0 ? LAMP_SPACING / 2 : LAMP_SPACING);
    for (let x = start; x <= DOWNTOWN.toX; x += LAMP_SPACING) {
      // The nearest spot to the even spacing that's clear of crossing streets and trees, if one is close.
      for (const nudge of NUDGES) {
        const place = besideMain(main, x + nudge, side);
        if (!place || place.x < DOWNTOWN.fromX || place.x > DOWNTOWN.toX) continue;
        if (crossing.some((r) => fromLine(r.p, place.x, place.z) < r.w / 2 + CLEAR_OF_CROSSING)) continue;
        if (trees.some((t) => Math.hypot(t.x - place.x, t.z - place.z) < CLEAR_OF_TREES)) continue;
        places.push(place);
        break;
      }
    }
  }
  return places;
}

/** How far along the street a post may move from its even spacing to find a clear spot (metres), nearest first. */
const NUDGES = [0, -2, 2, -4, 4, -6, 6, -8, 8];

/** A post's spot on one sidewalk of Main (-1 north, 1 south) at this x, facing the street, if Main runs there. */
function besideMain(main: readonly MapRoad[], x: number, side: number): LampPlace | null {
  const at = mainAt(main, x);
  if (!at) return null;
  let nx = at.dz, nz = -at.dx;
  if (Math.sign(nz) !== side) {
    nx = -nx;
    nz = -nz;
  }
  const out = at.width / 2 + LAMP_BEHIND_CURB;
  // Facing back towards the street's middle.
  return { x: at.x + nx * out, z: at.z + nz * out, heading: Math.atan2(-nx, -nz) };
}

/** How far a point is from a road's middle line (metres). */
function fromLine(p: readonly number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const l2 = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + (bx - ax) * t), z - (az + (bz - az) * t)));
  }
  return best;
}

const IRON = '#2a2c31';
const NAVY = '#1d2f5e';
const SUN = '#f29a2e';
const RAYS = '#d9482b';
const HILLS = '#4f8f3a';
const TEAL = '#1f8a86';
const CREAM = '#f4ecd8';
const COCO = '#8a6240';
const LEAVES = '#4e8a3c';
const FLOWERS = ['#d8343f', '#f6f2ea', '#ef7fa8', '#d8343f', '#f6f2ea', '#c8406e'];
const GLASS = '#f6f2e6';

/** The post: a fluted foot, a tall pole, the cap over the globe and the arms for the banner and baskets. Black iron. */
export function lampPostShape(): THREE.BufferGeometry {
  const part = new Part();
  part.add(new THREE.CylinderGeometry(0.3, 0.33, 0.12, 12).translate(0, 0.06, 0), IRON);
  // A fluted foot: the twelve flat faces read as flutes.
  part.add(new THREE.CylinderGeometry(0.17, 0.24, 1, 12).translate(0, 0.62, 0), IRON);
  part.add(new THREE.CylinderGeometry(0.12, 0.19, 0.1, 12).translate(0, 1.17, 0), IRON);
  part.add(new THREE.CylinderGeometry(0.065, 0.075, 3.15, 8).translate(0, 2.8, 0), IRON);
  for (const y of [2.0, 4.3]) part.add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10).translate(0, y, 0), IRON);
  // The globe's holder, and its cap with a finial.
  part.add(new THREE.CylinderGeometry(0.13, 0.08, 0.14, 10).translate(0, 4.41, 0), IRON);
  part.add(new THREE.ConeGeometry(0.32, 0.2, 10).translate(0, 5.08, 0), IRON);
  part.add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10).translate(0, 4.98, 0), IRON);
  part.add(new THREE.SphereGeometry(0.05, 6, 4).translate(0, 5.22, 0), IRON);
  part.add(new THREE.ConeGeometry(0.03, 0.14, 6).translate(0, 5.31, 0), IRON);
  // The banner's two arms, out towards the street, each ending in a ball.
  for (const y of [2.45, 3.62]) {
    part.add(box(0.035, 0.035, 0.74, 0, y - 0.018, 0.4), IRON);
    part.add(new THREE.SphereGeometry(0.04, 6, 4).translate(0, y, 0.78), IRON);
  }
  // The baskets' hooks, out to each side, with three chains down to each basket's rim.
  for (const x of [-1, 1]) {
    part.add(box(0.56, 0.035, 0.035, x * 0.3, 3.24, 0), IRON);
    part.add(box(0.03, 0.08, 0.03, x * 0.56, 3.18, 0), IRON);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const [cx, cz] = [x * 0.56 + Math.cos(a) * 0.2, Math.sin(a) * 0.2];
      const chain = new THREE.CylinderGeometry(0.008, 0.008, 1, 3);
      // From the hook down to the rim.
      const from = new THREE.Vector3(x * 0.56, 3.18, 0), to = new THREE.Vector3(cx, 2.82, cz);
      const length = from.distanceTo(to);
      chain.scale(1, length, 1);
      chain.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()));
      chain.translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
      part.add(chain, IRON);
    }
  }
  return part.finish(5.3);
}

/** The banner between the arms: navy "Downtown Pullman" with its sunrise (`design` 0), or teal "dine shop enjoy" (1). */
export function bannerShape(design: 0 | 1): THREE.BufferGeometry {
  const part = new Part();
  const mid = 0.44, bottom = 2.47, tall = 1.13, wide = 0.58;
  part.add(box(0.02, tall, wide, 0, bottom, mid), design === 0 ? NAVY : TEAL);
  // Pictures and words stand a hair proud of the cloth on both faces.
  const face = 0.03;
  if (design === 0) {
    // The words across the top, the sun rising over green hills, its rays fanned out above.
    part.add(box(face, 0.05, 0.4, 0, 3.4, mid), CREAM);
    part.add(box(face, 0.07, 0.46, 0, 3.27, mid), CREAM);
    for (let k = 0; k < 7; k++) {
      const a = (-0.42 + (k / 6) * 0.84) * Math.PI;
      part.add(box(face, 0.13, 0.025, 0, 0, 0).rotateX(a).translate(0, 2.84 + Math.cos(a) * 0.15, mid + Math.sin(a) * 0.15), RAYS);
    }
    part.add(halfDisc(0.13, face).translate(0, 2.8, mid), SUN);
    part.add(box(face, 0.2, wide, 0, bottom, mid), HILLS);
    part.add(halfDisc(0.2, face).scale(1, 0.45, 1).translate(0, 2.67, mid - 0.12), HILLS);
    part.add(halfDisc(0.24, face).scale(1, 0.35, 1).translate(0, 2.67, mid + 0.14), shade(HILLS, 0.85));
  } else {
    // "dine", "shop", "enjoy", one under another, with a bright dot.
    for (const [y, w] of [[3.28, 0.3], [3.04, 0.32], [2.8, 0.4]] as const) part.add(box(face, 0.08, w, 0, y, mid), CREAM);
    part.add(new THREE.SphereGeometry(0.045, 6, 4).scale(0.5, 1, 1).translate(0, 2.62, mid), SUN);
  }
  return part.finish(5.3);
}

/** A half disc standing in the banner's plane (y up, along z), flat side down, `thick` through. */
function halfDisc(radius: number, thick: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radius, radius, thick, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
}

/** The two hanging baskets: coco-lined iron bowls, heaped with red, white and pink flowers spilling over the sides. */
export function basketsShape(): THREE.BufferGeometry {
  const part = new Part();
  for (const side of [-1, 1]) {
    const cx = side * 0.56, rim = 2.82;
    part.add(new THREE.SphereGeometry(0.27, 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(cx, rim, 0), COCO);
    part.add(new THREE.CylinderGeometry(0.28, 0.28, 0.035, 10, 1, true).translate(cx, rim, 0), IRON);
    for (let k = 0; k < 4; k++) {
      // The iron ribs down the bowl.
      const a = (k / 4) * Math.PI * 2 + 0.4;
      part.add(box(0.02, 0.26, 0.02, 0, 0, 0).rotateZ(0.7).rotateY(a).translate(cx + Math.cos(a) * 0.2, rim - 0.24, -Math.sin(a) * 0.2), IRON);
    }
    // A mound of leaves, dotted with flowers, some trailing down the sides.
    part.add(new THREE.SphereGeometry(0.29, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(cx, rim - 0.01, 0), LEAVES);
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4 + side, r = k < 9 ? 0.12 + 0.13 * ((k * 0.37) % 1) : 0.29;
      const y = k < 9 ? rim + 0.1 + 0.06 * Math.cos(k * 1.3) : rim - 0.08 - 0.1 * ((k * 0.61) % 1);
      part.add(new THREE.IcosahedronGeometry(k < 9 ? 0.075 : 0.06, 0).translate(cx + Math.cos(a) * r, y, Math.sin(a) * r), FLOWERS[k % FLOWERS.length]);
    }
  }
  return part.finish(5.3);
}

function shade(hex: string, by: number): string {
  return `#${new THREE.Color(hex).multiplyScalar(by).getHexString()}`;
}

/** Downtown's lamp posts, ready to add to the scene. */
export interface LampPosts {
  group: THREE.Group;
  /** Where each globe is, for its glow after dark. */
  globes: THREE.Vector3[];
  /** Shows the baskets in summer, when they're hung out, and takes them in for the rest of the year. */
  setSeason(season: Season, snow: boolean): void;
}

/** Every lamp post, as a few instanced meshes: the posts, the globes (which glow at night), the two banners and the baskets. */
export function buildLampPosts(places: readonly LampPlace[], groundAt: (x: number, z: number) => number): LampPosts {
  const group = new THREE.Group();
  group.name = 'lamp-posts';
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(painted);
  const matrices = places.map(({ x, z, heading }) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, groundAt(x, z), z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading),
    new THREE.Vector3(1, 1, 1),
  ));
  const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, which: readonly number[], name: string) => {
    const mesh = new THREE.InstancedMesh(geometry, material, which.length);
    which.forEach((i, k) => mesh.setMatrixAt(k, matrices[i]));
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const all = places.map((_, i) => i);
  instanced(lampPostShape(), painted, all, 'lamp-post');
  // The two banners take turns along each sidewalk.
  instanced(bannerShape(0), painted, all.filter((i) => i % 2 === 0), 'lamp-banner-downtown');
  instanced(bannerShape(1), painted, all.filter((i) => i % 2 === 1), 'lamp-banner-dine');
  const baskets = instanced(basketsShape(), painted, all, 'lamp-baskets');
  const glass = new THREE.MeshLambertMaterial({ color: GLASS, flatShading: true });
  glowsAtNight(glass);
  const globe = new THREE.SphereGeometry(0.27, 10, 7).scale(1, 1.12, 1).translate(0, GLOBE_HEIGHT, 0);
  instanced(globe, glass, all, 'lamp-globes').castShadow = false;
  const globes = matrices.map((m) => new THREE.Vector3(0, GLOBE_HEIGHT, 0).applyMatrix4(m));
  return {
    group,
    globes,
    setSeason(season, snow) {
      baskets.visible = season === 'summer' && !snow;
    },
  };
}

/** Frosted glass that lights up warm after dark. */
export function glowsAtNight(material: THREE.Material): void {
  patchShader(material, 'lamp-globe', (shader) => {
    shader.uniforms.uGlobeNight = NIGHT_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlobeNight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.85, 0.6) * uGlobeNight;');
  });
}

/** Downtown Main's lamps for the street lights: no usual lights along that stretch, and a smaller glow round each globe. */
export function ownLamps(lamps: LampPosts): OwnLamps {
  return {
    covers: (road, x) => road.n === MAIN && x >= DOWNTOWN.fromX - LAMP_SPACING / 2 && x <= DOWNTOWN.toX + LAMP_SPACING / 2,
    glows: lamps.globes,
    size: 5,
  };
}
