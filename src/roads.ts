import * as THREE from 'three';
import { paving } from './brickStreets';
import { PAVED_GAPS } from './crossingIslands';
import { layCorners } from './cornerPaving';
import type { FlatPoints, MapData, MapRoad } from './data';
import { roadTopsOf, type RoadTops } from './drive/roadTops';
import { PALETTE } from './palette';
import { RibbonBuilder } from './ribbons';
import { allMarkings } from './roadMarkings';
import type { LanesOnLots } from './lanesOnLots';
import type { CornerFinder } from './roundCorners';
import { SNOW_UNIFORM, WINTER_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { offConcrete } from './siteFixes';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';
import { outsideCircles, type Bulb } from './turningCircles';
import { PACKED_SNOW, SNOW_WHITE } from './winterPaving';

/** How far a dead-end street reaches into its bulb (metres). */
const BULB_OVERLAP = 1.5;

/** Smaller roads are drawn first and lower, so big roads sit on top where they meet. */
const ROAD_ORDER = { service: 0, minor: 1, major: 2, path: -1 } as const;

/** How high a road's surface is drawn above the ground (metres). */
export function roadLift(kind: MapRoad['k']): number {
  return 0.25 + ROAD_ORDER[kind] * 0.04;
}

/**
 * Streets as painted asphalt on the ground (decision 0015), with their real paint
 * from OpenStreetMap: centre and lane lines, crosswalks and stop lines (`roadMarkings.ts`).
 */
export function buildRoads(...args: Parameters<typeof roadShapes>): THREE.Object3D {
  return roadMeshes(roadShapes(...args));
}

/** The streets' surface and the paint on it. */
export interface RoadShapes { asphalt: THREE.BufferGeometry; markings: THREE.BufferGeometry }

/** Works out the streets' shapes. */
export function roadShapes(map: Pick<MapData, 'roads' | 'crossings' | 'stops'>, terrain: Terrain, bulbs: readonly Bulb[] = [], corners?: CornerFinder, concrete: readonly FlatPoints[] = [], onLots?: LanesOnLots): RoadShapes {
  const asphalt = new RibbonBuilder(terrain);
  const markings = new RibbonBuilder(terrain);
  const colours = {
    major: new THREE.Color(PALETTE.roadMajor),
    minor: new THREE.Color(PALETTE.roadMinor),
    service: new THREE.Color(PALETTE.roadService),
  };
  const bricks = new THREE.Color(PALETTE.roadBrick);
  // Draw smaller roads first so big roads sit on top where they meet.
  const roads = map.roads.filter((r) => r.k !== 'path').sort((a, b) => ROAD_ORDER[a.k] - ROAD_ORDER[b.k]);
  // A dead-end street stops a little inside its bulb, so the two don't overlap and flicker.
  const ends = new Map<MapRoad, { x: number; z: number; r: number }[]>();
  for (const b of bulbs) {
    const road = map.roads[b.road];
    ends.set(road, [...(ends.get(road) ?? []), { x: b.x, z: b.z, r: b.r - BULB_OVERLAP }]);
  }
  const seeds = new Map<MapRoad, number>();
  for (const road of roads) {
    seeds.set(road, asphalt.nextSeed);
    const colour = colours[road.k as keyof typeof colours], lift = roadLift(road.k);
    const circles = ends.get(road);
    if (road.k === 'service') for (const piece of (onLots?.left.get(road) ?? [road.p]).flatMap((p) => offConcrete(p, concrete))) asphalt.add(piece, road.w, colour, lift, road.b === 1);
    else if (!circles) for (const { p, brick } of paving(road)) asphalt.add(p, road.w, brick ? bricks : colour, lift, road.b === 1);
    else for (const piece of outsideCircles(road.p, circles)) asphalt.add(piece, road.w, colour, lift, road.b === 1);
  }
  // The round bulbs at the dead ends (`turningCircles.ts`), a hair over their street.
  for (const b of bulbs) asphalt.addDisc(b.x, b.z, b.r, b.dx, b.dz, colours[b.kind as keyof typeof colours], roadLift(b.kind) + 0.01);
  // The small gaps between streets that are really road, just under every street.
  for (const g of PAVED_GAPS) asphalt.addDisc(g.x, g.z, g.r, 1, 0, colours[g.kind], roadLift('service') - 0.01, false);
  const paint = { white: new THREE.Color(PALETTE.roadPaint), yellow: new THREE.Color(PALETTE.roadLine) };
  // Above every street, so a crosswalk shows where it runs into the street it crosses.
  for (const m of allMarkings(map.roads, map.crossings ?? [], map.stops ?? [], corners)) markings.add(m.p, m.w, paint[m.colour], onLots && !m.bridge && onAll(m.p, onLots.covers) ? LOT_PAINT_LIFT : 0.38, m.bridge);

  const surface = asphalt.geometry(), tops = roadTopsOf(surface);
  if (corners) {
    // The rounded corners, lying on the streets as drawn.
    layCorners(asphalt, corners, (i) => {
      const road = map.roads[i];
      return { road, colour: colours[road.k as keyof typeof colours], seed: seeds.get(road) ?? 0, lift: roadLift(road.k) };
    }, tops, terrain);
    asphalt.geometry(surface);
    tops.follow(surface);
  }
  const lines = markings.geometry();
  layOn(tops, lines);
  return { asphalt: surface, markings: lines };
}

/** The streets, ready to add to the scene. */
export function roadMeshes({ asphalt, markings }: RoadShapes): THREE.Object3D {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  paintedAsphalt(material);
  const paintMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  wornPaint(paintMaterial);
  const group = new THREE.Group();
  group.name = 'roads';
  const surface = new THREE.Mesh(asphalt, material);
  // Drive mode's wheels roll on this (see `drive/roadTops.ts`).
  surface.name = 'asphalt';
  const lines = new THREE.Mesh(markings, paintMaterial);
  lines.name = 'road-markings';
  group.add(surface, lines);
  return group;
}

/** Paint on a lane laid as part of a lot, which lies lower than the streets (metres above the ground). */
const LOT_PAINT_LIFT = 0.09;

const onAll = (p: FlatPoints, covers: LanesOnLots['covers']) => p.every((_, i) => i % 2 === 1 || covers(p[i], p[i + 1]));

/** Paint lies this far above the asphalt under it (metres). */
const PAINT_ABOVE = 0.05;

/**
 * Raises the paint wherever the asphalt under it stands higher: a wide street is lifted clear of
 * folds in the ground (`ribbons.ts`) that a thin line of paint isn't, and hid about a quarter of
 * it, leaving crosswalks as stray triangles.
 */
function layOn(tops: RoadTops, paint: THREE.BufferGeometry): void {
  const position = paint.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), top = tops.at(position.getX(i), position.getZ(i), y);
    if (top !== null && top + PAINT_ABOVE > y) position.setY(i, top + PAINT_ABOVE);
  }
  paint.computeVertexNormals();
}

/** Shared by the asphalt and the paint: a smooth noise without sin(), steady far from the middle of town. */
export const NOISE = `
float roadHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float roadNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(roadHash(i), roadHash(i + vec2(1.0, 0.0)), f.x),
             mix(roadHash(i + vec2(0.0, 1.0)), roadHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

/**
 * Two marks for `PLACE_GRAIN`: how far p is (metres) from a wandering line, where a smooth noise
 * crosses its middle, and small round stones. `px` is how much ground a pixel covers.
 */
export const MARKS = `
float roadLine(vec2 p, float px) {
  float n = roadNoise(p) - 0.5;
  return abs(n) * px / max(length(vec2(dFdx(n), dFdy(n))) * 1.41, 1e-5);
}
// Round stones scattered over about half the cells of a size m grid: 1 on one, 0 off it.
float roadStones(vec2 p, float size, float px) {
  vec2 cell = floor(p / size);
  float kind = roadHash(cell + 3.0);
  if (kind > 0.5) return 0.0;
  vec2 middle = (cell + 0.2 + 0.6 * vec2(roadHash(cell + 11.0), roadHash(cell + 29.0))) * size;
  float radius = size * (0.08 + 0.24 * kind);
  return 1.0 - smoothstep(radius - px, radius + px, length(p - middle));
}`;

/**
 * Streets in winter (decision 0135). All winter they're paler, with dried salt in streaks
 * along the lanes and sand and grit swept into the gutters. When it snows they're ploughed:
 * bare, wet tyre tracks in each lane, trodden slush and snow between them, and the plough's
 * bank of fresh snow along each edge. Side streets and lanes (a coin toss per street) are
 * ploughed less well than others.
 */
const WINTER_STREET = `
  if (uRoadWinter > 0.5 || uRoadSnow > 0.5) {
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    // Bleached by salt: paler and greyer, with whiter streaks along each lane.
    c = mix(c, vec3(lum) * vec3(1.18, 1.18, 1.21), 0.35);
    float salt = smoothstep(0.5, 0.8, roadNoise(vec2(along * 0.045, across * 2.2 + vRoad.z * 13.0)));
    c = mix(c, vec3(0.64, 0.65, 0.67), salt * 0.4);
    // Grit and sand along the gutters.
    float grit = smoothstep(0.7, 0.95, abs(across)) * (0.55 + 0.45 * roadNoise(vRoadWorld.xz * 0.6));
    c = mix(c, vec3(0.55, 0.5, 0.44), grit * 0.55);
  }
  if (uRoadSnow > 0.5) {
    // Where streets meet, everything's churned to slush: tracks and banks only show away from
    // a strip's ends, which also hides where crossing streets' strips overlap.
    float away = smoothstep(5.0, 14.0, vRoadEnd);
    // Tyre tracks: two to a lane, wandering a little, soft-edged.
    float wobble = (roadNoise(vec2(along * 0.06, vRoad.z * 5.0)) - 0.5) * 0.12;
    float a = abs(across + wobble);
    float tyres = max(smoothstep(0.17, 0.03, abs(a - 0.3)), smoothstep(0.17, 0.03, abs(a - 0.64))) * away;
    // How well this street has been ploughed, and patches of slush (the same for overlapping streets).
    float ploughed = mix(0.3, 0.8, roadHash(vec2(vRoad.z * 61.0, 3.0)));
    float patchy = roadNoise(vRoadWorld.xz * 0.12) * 0.55 + roadNoise(vRoadWorld.xz * 0.5 + 4.0) * 0.3 + roadNoise(vRoadWorld.xz * 2.0) * 0.15;
    float bare = clamp(tyres * (0.45 + ploughed * 0.5) + smoothstep(0.62, 0.38, patchy) * ploughed * 0.7, 0.0, 1.0);
    vec3 wet = c * vec3(0.7, 0.73, 0.8);
    vec3 slush = mix(${PACKED_SNOW} * 0.86, ${PACKED_SNOW}, smoothstep(0.4, 0.7, patchy));
    c = mix(slush, wet, bare);
    // The plough's bank of fresh snow over each gutter, with a ragged edge.
    float edge = 0.86 - 0.08 * roadNoise(vec2(along * 0.3, sign(across) * 9.0 + vRoad.z));
    c = mix(c, ${SNOW_WHITE}, smoothstep(edge, edge + 0.05, abs(across)) * away);
  }`;

/**
 * What asphalt is made of, seen up close (decision 0176): stones in the tar, a dabbed mottle,
 * thin cracks, and wider ones mended with wandering lines of black tar. It paints the colour `c`
 * at `p` in town, where a pixel covers `px` metres. Streets and parking lots share it.
 *
 * All of it is laid by place in town rather than along each strip, so it runs unbroken through
 * junctions, where strips overlap. Each layer fades before it gets as small as a pixel.
 */
export const PLACE_GRAIN = `
    // Dabs of lighter and darker grey, about a metre across.
    float dabs = roadNoise(p * 0.8 + 31.0) * 0.6 + roadNoise(p * 2.1 + 7.0) * 0.4;
    c *= 1.0 + (dabs - 0.5) * 0.3 * (1.0 - smoothstep(0.3, 1.2, px));
    // Stones in the tar, close up: some pale, some dark.
    float close = 1.0 - smoothstep(0.02, 0.08, px);
    if (close > 0.0) {
      c *= 1.0 + close * (roadStones(mat2(0.8, 0.6, -0.6, 0.8) * p, 0.13, px) * 0.24 - roadStones(mat2(0.96, -0.28, 0.28, 0.96) * p + 5.3, 0.19, px) * 0.2 + (roadNoise(p * 5.0) - 0.5) * 0.18);
    }
    float seen = 1.0 - smoothstep(0.05, 0.22, px);
    if (seen > 0.0) {
      // Older stretches are cracked: thin and dark, or mended with a wide, wandering line of tar.
      float old = roadNoise(p * 0.045 + 53.0);
      vec2 q = p + (vec2(roadNoise(p * 0.7), roadNoise(p * 0.7 + 19.0)) - 0.5) * 1.6;
      float tar = roadLine(q * 0.13 + 3.0, px);
      c *= 1.0 - 0.45 * seen * smoothstep(0.52, 0.6, old) * (1.0 - smoothstep(0.05, 0.08 + px, tar));
      float crack = roadLine(q * 0.34 + 77.0, px);
      c *= 1.0 - 0.3 * seen * smoothstep(0.5, 0.4, old) * smoothstep(0.45, 0.6, roadNoise(p * 0.21 + 5.0)) * (1.0 - smoothstep(0.012, 0.03 + px, crack));
    }`;

/**
 * Bricks laid across the street in running bond, a little bigger than life: each its own shade,
 * some nearly black from the kiln, with sandy joints close up and worn, patchy courses further off.
 */
const BRICKS = `
      vec2 b = vec2(across * 3.5 / 0.42, along / 0.17);
      b.x += 0.5 * mod(floor(b.y), 2.0);
      vec2 which = floor(b), in1 = fract(b);
      float shade = roadHash(which + 17.0);
      float eachOne = 1.0 - smoothstep(0.1, 0.45, px);
      c *= 1.0 + eachOne * ((shade - 0.5) * 0.42 - 0.3 * step(0.93, shade));
      c = mix(c, c * vec3(1.12, 0.94, 0.82), eachOne * step(roadHash(which + 71.0), 0.25));
      float joint = max(smoothstep(0.43, 0.49, abs(in1.x - 0.5)), smoothstep(0.34, 0.47, abs(in1.y - 0.5)));
      c = mix(c, vec3(0.34, 0.25, 0.19), joint * 0.6 * (1.0 - smoothstep(0.03, 0.16, px)));
      // Worn and sunken stretches, a few metres long.
      c *= 1.0 + (roadNoise(vec2(along * 0.35, across * 1.6 + 5.0)) - 0.5) * 0.3;
      c *= 1.0 + (roadNoise(vec2(along * 2.4, across * 0.8)) - 0.5) * 0.16 * (1.0 - smoothstep(0.3, 1.2, px));`;

/** A street's grain, with dust in its gutters. */
const ROAD_GRAIN = `
  {
    vec2 p = vRoadWorld.xz;
    float px = length(fwidth(p));
    if (brick) {
${BRICKS}
    } else {
${PLACE_GRAIN}
    }
    // Dust and grit blown into the gutters, in ragged drifts.
    float drift = smoothstep(0.84, 0.99, abs(across) + (roadNoise(p * 0.9 + 11.0) - 0.5) * 0.18);
    c = mix(c, vec3(0.56, 0.5, 0.41), drift * 0.3 * (1.0 - smoothstep(0.3, 1.0, px)));
  }`;

/** Passes each point's place along and across its strip, and where it is in town, to the picture. */
function roadVaryings(shader: Parameters<THREE.Material['onBeforeCompile']>[0]): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 roadCoord;\nattribute float roadEnd;\nvarying vec3 vRoad;\nvarying vec3 vRoadWorld;\nvarying float vRoadEnd;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvRoad = roadCoord;\nvRoadWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRoadEnd = roadEnd;');
}

/**
 * The storybook asphalt: broad warm and cool patches, brush strokes running along the
 * street, lighter tracks worn by tyres, a cooler gutter along each edge, a few darker
 * patched repairs, and up close the stones, cracks and tar of `ROAD_GRAIN`. The fine strokes fade where a pixel covers more than about a metre.
 */
export function paintedAsphalt(material: THREE.Material): void {
  patchShader(material, 'painted-asphalt', (shader) => {
    roadVaryings(shader);
    Object.assign(shader.uniforms, { uRoadWinter: WINTER_UNIFORM, uRoadSnow: SNOW_UNIFORM });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uRoadWinter;\nuniform float uRoadSnow;\nvarying vec3 vRoad;\nvarying vec3 vRoadWorld;\nvarying float vRoadEnd;\n${NOISE}${MARKS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  float along = vRoad.x, across = vRoad.y;
  // (Only the brick streets are red.)
  bool brick = c.r > c.b * 2.0;
  float near = 1.0 - smoothstep(0.25, 1.4, length(fwidth(vRoadWorld)));
  // Broad patches of warmer and cooler grey across town.
  float broad = roadNoise(vRoadWorld.xz * 0.025 + vRoad.z * 17.0);
  c *= mix(vec3(0.93, 0.95, 1.04), vec3(1.06, 1.02, 0.95), broad);
  // Brush strokes along the street.
  float stroke = roadNoise(vec2(along * 0.16, across * 3.5 + vRoad.z * 31.0)) * 0.6 + roadNoise(vec2(along * 0.45, across * 8.0 + 3.7)) * 0.4;
  c *= 1.0 + (stroke - 0.5) * 0.2 * near;
  // Tyres wear lighter tracks in each lane.
  float track = smoothstep(0.14, 0.0, abs(abs(across) - 0.62)) + smoothstep(0.1, 0.0, abs(abs(across) - 0.3));
  c *= 1.0 + 0.05 * track * near;
  // A cooler, darker gutter along each edge.
  c *= mix(vec3(1.0), vec3(0.84, 0.86, 0.94), smoothstep(0.8, 1.0, abs(across)));
  // Now and then a darker patch where the street was mended.
  vec2 cell = vec2(floor(along / 11.0), floor((across + 1.0) * 1.5));
  if (!brick && roadHash(cell + vRoad.z * 97.0) < 0.07) {
    vec2 f = vec2(fract(along / 11.0), fract((across + 1.0) * 1.5));
    float inside = step(0.18, f.x) * step(f.x, 0.72) * step(0.15, f.y) * step(f.y, 0.85);
    c *= mix(1.0, 0.86, inside * (0.4 + 0.6 * near));
  }
${ROAD_GRAIN}
${WINTER_STREET}
  diffuseColor.rgb = c;
}`);
  });
}

/** Road paint, a little worn in places, with the brush strokes of the storybook finish. */
function wornPaint(material: THREE.Material): void {
  paintedFinish(material);
  patchShader(material, 'worn-paint', (shader) => {
    roadVaryings(shader);
    Object.assign(shader.uniforms, { uRoadWinter: WINTER_UNIFORM, uRoadSnow: SNOW_UNIFORM });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uRoadWinter;\nuniform float uRoadSnow;\nvarying vec3 vRoad;\nvarying vec3 vRoadWorld;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float wear = roadNoise(vRoadWorld.xz * 0.9) * roadNoise(vRoadWorld.xz * 0.21 + 5.0);
  diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.25, 0.6, wear);
  // Winter's salt dulls the paint, and snow hides it in patches.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.73, 0.75), 0.1 * max(uRoadWinter, uRoadSnow));
  if (uRoadSnow > 0.5) {
    float hidden = smoothstep(0.4, 0.6, roadNoise(vRoadWorld.xz * 0.35) * 0.7 + roadNoise(vRoadWorld.xz * 1.3) * 0.3);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${PACKED_SNOW}, hidden);
  }
}`);
  });
}
