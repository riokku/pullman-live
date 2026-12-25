import * as THREE from 'three';
import type { FlatPoints } from './data';
import type { BushData } from './bushes';
import { distanceToSegment, SpatialGrid } from './lines';
import { insideRing } from './parkingLots';
import { hashString, seededRandom } from './random';
import { patchShader } from './shaderPatch';
import type { Season } from './seasons';
import type { SiteFix } from './siteFixes';
import { paintedFinish } from './storybook';

/**
 * What grows in the parking lots' bark beds (decision 0213): low shrubs and clumps of ornamental
 * grass on bark mulch. The aerial photos show them sparse, in loose groups, with bark between.
 * They show that something grows, not each plant, so where each stands is worked out here.
 */

/** A plant: where it stands, how tall it is and how far it reaches from its middle (metres). */
export interface BedPlant { x: number; z: number; height: number; radius: number }

/** One shrub for each of this much bed (square metres), and at most this many in a bed. */
const SHRUB_AREA = 9, MOST_SHRUBS = 26;
/** Grass clumps for each shrub's worth of bed. */
const CLUMPS_PER_SHRUB = 1.6;
/** Plants keep this far inside a bed's outline beyond their own reach (metres): the curb is 0.2 m of it. */
const EDGE = 0.3;

function area(ring: FlatPoints): number {
  let twice = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) twice += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
  return Math.abs(twice) / 2;
}

/** How far a point is from an outline (metres). */
function fromEdge(x: number, z: number, ring: FlatPoints): number {
  let near = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) near = Math.min(near, distanceToSegment(x, z, ring[j], ring[j + 1], ring[i], ring[i + 1]));
  return near;
}

/**
 * The shrubs and grass clumps for one bed, the same on every visit. `standing` is what the survey
 * found there already (x, z and reach), which nothing is planted under.
 */
export function plantBed(ring: FlatPoints, standing: readonly { x: number; z: number; r: number }[] = []): { shrubs: BedPlant[]; clumps: BedPlant[] } {
  const rand = seededRandom(hashString(`bed ${ring[0]} ${ring[1]}`));
  const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
  const minX = Math.min(...xs), minZ = Math.min(...zs), wide = Math.max(...xs) - minX, deep = Math.max(...zs) - minZ;
  const taken = [...standing];
  const place = (count: number, size: () => Omit<BedPlant, 'x' | 'z'>, gap: number): BedPlant[] => {
    const plants: BedPlant[] = [];
    for (let tries = count * 14; tries > 0 && plants.length < count; tries--) {
      const x = minX + rand() * wide, z = minZ + rand() * deep, { height, radius } = size();
      if (!insideRing(x, z, ring) || fromEdge(x, z, ring) < radius + EDGE) continue;
      if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + radius + gap)) continue;
      taken.push({ x, z, r: radius });
      plants.push({ x, z, height, radius });
    }
    return plants;
  };
  const wanted = area(ring) / SHRUB_AREA;
  const shrubs = place(Math.min(MOST_SHRUBS, Math.ceil(wanted)), () => {
    const size = rand();
    return { height: 0.45 + 0.6 * size, radius: 0.4 + 0.45 * size };
  }, 0.25);
  const clumps = place(Math.min(MOST_SHRUBS * 2, Math.ceil(wanted * CLUMPS_PER_SHRUB)), () => {
    const size = rand();
    return { height: 0.45 + 0.35 * size, radius: 0.2 + 0.1 * size };
  }, 0.05);
  return { shrubs, clumps };
}

/** The bark beds' outlines in a place. */
const barkBeds = (fix: SiteFix) => (fix.islands ?? []).filter((i) => i.top === 'bark' && !i.street).map((i) => i.p);

/** Every so many shrubs in the beds is an evergreen, by the survey's own mark for one. */
const EVERGREEN_SHARE = 0.4;
/** A bush this far outside a bed can still reach into it (metres). */
const WIDEST = 3;

/**
 * Plants every bark bed: adds the shrubs to the survey's bushes (five numbers each), so they're
 * drawn, shaded, turned by the seasons and snowed on like the rest, and returns the grass clumps
 * place by place.
 */
export function plantLotBeds(fixes: readonly SiteFix[], data: Pick<BushData, 'bushes' | 'surveyed'>, trees: readonly number[]): BedPlant[][] {
  const { bushes } = data;
  data.surveyed = bushes.length / 5;
  // The survey found far more than stands near any bed: file the beds, and pick out what's by each.
  const by = new Map<FlatPoints, { x: number; z: number; r: number }[]>(), beds = new SpatialGrid<FlatPoints>(20);
  for (const ring of fixes.flatMap(barkBeds)) {
    const xs = ring.filter((_, i) => i % 2 === 0), zs = ring.filter((_, i) => i % 2 === 1);
    by.set(ring, []);
    beds.add(Math.min(...xs) - WIDEST, Math.min(...zs) - WIDEST, Math.max(...xs) + WIDEST, Math.max(...zs) + WIDEST, ring);
  }
  const note = (x: number, z: number, r: number) => { for (const ring of beds.at(x, z)) by.get(ring)!.push({ x, z, r }); };
  for (let i = 0; i + 4 < bushes.length; i += 5) note(bushes[i], bushes[i + 1], bushes[i + 3]);
  // Only a trunk is in the way: shrubs grow happily under a tree.
  for (let i = 0; i + 4 < trees.length; i += 5) note(trees[i], trees[i + 1], 0.5);
  const rand = seededRandom(213);
  return fixes.map((fix) => barkBeds(fix).flatMap((ring) => {
    const { shrubs, clumps } = plantBed(ring, by.get(ring));
    for (const s of shrubs) bushes.push(s.x, s.z, s.height, s.radius, rand() < EVERGREEN_SHARE ? 1 : 0);
    return clumps;
  }));
}

/** A clump of ornamental grass, a unit tall: many thin blades rising together and arching over at the tips. */
export function clumpShape(): THREE.BufferGeometry {
  const rand = seededRandom(212);
  const positions: number[] = [], colours: number[] = [], index: number[] = [];
  for (let b = 0; b < 22; b++) {
    const turn = b * 2.4 + rand() * 0.5, out = [Math.cos(turn), Math.sin(turn)];
    // The outer blades lean out furthest and stay lowest.
    const outer = b / 21, lean = 0.12 + outer * 0.62, tall = 1 - outer * 0.42 * (0.7 + rand() * 0.6), wide = 0.028 + rand() * 0.014, start = positions.length / 3;
    for (const [up, side] of [[0, -1], [0, 1], [0.6, -0.9], [0.6, 0.9], [1, 0]]) {
      const reach = 0.05 + outer * 0.07 + lean * up ** 2.4;
      positions.push(out[0] * reach - out[1] * side * wide, (up - outer * 0.22 * up ** 5) * tall, out[1] * reach + out[0] * side * wide);
      const light = 0.62 + 0.62 * up;
      colours.push(light, light, light * (1 - 0.06 * up));
    }
    index.push(...[0, 1, 2, 2, 1, 3, 2, 3, 4].map((i) => start + i));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  shape.setIndex(index);
  return shape;
}

/** The clumps through the year: fresh green, then blue-green, then gold, then straw left standing over the winter. */
const CLUMP_COLOURS: Record<Season, string> = { spring: '#a9cf6a', summer: '#a3b56a', fall: '#dcae5c', winter: '#cbb083' };
/** The clumps are only drawn from this near (metres): beyond it they're a dot or two. */
const CLUMP_REACH = 110;

/** The grass clumps in the beds, a group for each place that's only drawn from nearby. */
export function buildBedGrass(places: readonly BedPlant[][], groundAt: (x: number, z: number) => number): { group: THREE.Group; setSeason: (season: Season, snow: boolean) => void } {
  const group = new THREE.Group();
  group.name = 'bed-grass';
  const shape = clumpShape();
  // Lit from above on both sides, as one soft clump.
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  patchShader(material, 'bed-grass', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  });
  const rand = seededRandom(214);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), shade = new THREE.Color();
  for (const plants of places) {
    if (!plants.length) continue;
    const x = plants.reduce((s, p) => s + p.x, 0) / plants.length, z = plants.reduce((s, p) => s + p.z, 0) / plants.length, y = groundAt(x, z);
    const clumps = new THREE.InstancedMesh(shape, material, plants.length);
    clumps.raycast = () => {}; // never picked by taps or clicks
    plants.forEach((p, i) => {
      // The clump's foot goes down to the soil, which lies a little over the ground.
      m.compose(new THREE.Vector3(p.x - x, groundAt(p.x, p.z) + 0.12 - y, p.z - z), q.setFromAxisAngle(up, rand() * Math.PI * 2), new THREE.Vector3(p.height * 0.9, p.height, p.height * 0.9));
      clumps.setMatrixAt(i, m);
      const light = 0.85 + rand() * 0.3;
      clumps.setColorAt(i, shade.setRGB(light, light, light * (0.85 + rand() * 0.25)));
    });
    const near = new THREE.LOD();
    near.position.set(x, y, z);
    near.addLevel(clumps, 0);
    near.addLevel(new THREE.Object3D(), CLUMP_REACH);
    group.add(near);
  }
  return {
    group,
    setSeason(season, snow) {
      material.color.set(CLUMP_COLOURS[season]);
      // Snow on the ground weighs the old stalks down out of sight.
      group.visible = !snow;
    },
  };
}

/** Bark mulch: chips in a few browns, dabbed on close up and softening to the painted finish further off. */
export function barkFinish(material: THREE.Material): void {
  // (A later change to the colour goes in ahead of an earlier one: painted first, then the chips, then any snow.)
  patchShader(material, 'bark-chips', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 p = vStoryWorld.xz;
  float spread = length(fwidth(p));
  // Drifts of redder, fresher bark and greyer, older bark, metres across.
  float age = storyNoise(p * 0.45 + 3.0);
  diffuseColor.rgb *= mix(vec3(0.86, 0.89, 0.94), vec3(1.12, 1.02, 0.92), smoothstep(0.25, 0.75, age));
  // Single chips, each lying its own way.
  float chips = 1.0 - smoothstep(0.02, 0.07, spread);
  if (chips > 0.0) {
    vec2 q = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
    float chip = storyNoise(q * vec2(9.0, 24.0)) * 0.5 + storyNoise(p * vec2(23.0, 8.0) + 5.0) * 0.5;
    diffuseColor.rgb *= 1.0 + (smoothstep(0.35, 0.65, chip) - 0.5) * 0.5 * chips;
  }
}`);
  });
  paintedFinish(material);
}
