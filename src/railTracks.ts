import * as THREE from 'three';
import type { FlatPoints, MapData } from './data';
import { densify, stripHeightAt, stripOnGround, type Strip } from './ribbons';
import { StreetFinder } from './roadMarkings';
import { roadLift } from './roads';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { paintedFinish } from './storybook';
import type { Terrain } from './terrain';

/**
 * The railway track still in the ground (decision 0073). OpenStreetMap maps about 11 km of
 * disused branch line in the map: the old Washington and Idaho Railway and the P&L Subdivision.
 * The aerial photos show their rails and sleepers still there, crossing streets and running behind
 * the shops, with old rail cars parked on one stretch. The map drew none of them. Now each is
 * a bed of ballast with weathered sleepers across it, weeds coming through where the line is
 * disused, and two rusty steel rails on top. Where the track crosses a street, the rails show
 * through the asphalt, as they do in the street.
 */

/** Standard gauge between the rails (metres), and each rail's width and height above the bed. */
const GAUGE = 1.435;
const RAIL_WIDTH = 0.07;
const RAIL_HIGH = 0.14;
/** The bed of ballast: its width, and how far above the ground it's drawn (under the streets). */
const BED_WIDTH = 3.2;
const BED_LIFT = 0.04;
/** How long one repeat of the bed's picture is along the track (metres): two sleepers. */
const BED_REPEAT = 1.2;
/** Where the track crosses a street, the rails' tops stand this far above its asphalt (metres). */
const RAIL_LIP = 0.05;
/** Track further than this beyond the map's edge isn't drawn (metres): the fog hides it. */
const PAST_EDGE = 300;

const RUST = '#6e4c38';
const STEEL = '#aaa49c';

/** The track lines to draw, each cut to the stretch within reach of the map, with whether it's disused. */
export function trackLines(map: Pick<MapData, 'rails'>, bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): { p: number[]; disused: boolean }[] {
  const inReach = (x: number, z: number) => x > bounds.minX - PAST_EDGE && x < bounds.maxX + PAST_EDGE && z > bounds.minZ - PAST_EDGE && z < bounds.maxZ + PAST_EDGE;
  const out: { p: number[]; disused: boolean }[] = [];
  for (const rail of map.rails) {
    let run: number[] = [];
    const flush = () => {
      if (run.length >= 4) out.push({ p: run, disused: rail.d === 1 });
      run = [];
    };
    for (let i = 0; i + 1 < rail.p.length; i += 2) {
      if (inReach(rail.p[i], rail.p[i + 1])) run.push(rail.p[i], rail.p[i + 1]);
      else flush();
    }
    flush();
  }
  return out;
}

/** The bed under the track: a strip on the ground with `uv` across it (0 to 1) and along it (one per repeat), and `trackWeeds` 1 where disused. */
export function trackBedGeometry(lines: readonly { p: FlatPoints; disused: boolean }[], terrain: Terrain): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], weeds: number[] = [], indices: number[] = [];
  for (const { p, disused } of lines) {
    const line = densify(p, terrain.step / 2);
    const strip = stripOnGround(terrain, line, BED_WIDTH);
    const start = positions.length / 3;
    let along = 0;
    for (let v = 0; v < strip.xs.length; v++) {
      const i = Math.floor(v / strip.rows), r = v % strip.rows;
      if (r === 0 && i > 0) along += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]);
      positions.push(strip.xs[v], strip.ys[v] + BED_LIFT, strip.zs[v]);
      uvs.push(r / (strip.rows - 1), along / BED_REPEAT);
      weeds.push(disused ? 1 : 0);
    }
    for (const t of strip.triangles) indices.push(start + t);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('trackWeeds', new THREE.Float32BufferAttribute(weeds, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The rails: along each line, two steel bars (rusty sides, a worn bright top) a gauge apart, on the
 * bed, or on a street's asphalt where they cross one. `groundAt` is the ground's height.
 */
export function railGeometry(lines: readonly { p: FlatPoints }[], terrain: Pick<Terrain, 'heightAt' | 'step'>, streets: StreetFinder): THREE.BufferGeometry {
  const step = terrain.step / 4;
  // Each street's surface as the roads draw it, worked out the first time a rail crosses it.
  const surfaces = new Map<FlatPoints, Strip>();
  const positions: number[] = [], colours: number[] = [];
  const rust = new THREE.Color(RUST), steel = new THREE.Color(STEEL);
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, colour: THREE.Color) => {
    for (const v of [a, b, c, a, c, d]) {
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  /** The top of the rails at (x, z): on the bed, or just above a street's asphalt. */
  const topAt = (x: number, z: number) => {
    const street = streets.at(x, z, 0);
    if (street && street.road.b !== 1) {
      const { road } = street;
      let surface = surfaces.get(road.p);
      if (!surface) surfaces.set(road.p, (surface = stripOnGround(terrain, densify(road.p, terrain.step / 2), road.w)));
      const y = stripHeightAt(surface, x, z);
      if (y !== null) return y + roadLift(road.k) + RAIL_LIP;
    }
    return terrain.heightAt(x, z) + BED_LIFT + RAIL_HIGH;
  };
  for (const { p } of lines) {
    const line = densify(p, step);
    const n = line.length / 2;
    for (const offset of [-GAUGE / 2, GAUGE / 2]) {
      let previous: THREE.Vector3[] | null = null;
      for (let i = 0; i < n; i++) {
        // The way across the track here: from the line's direction, averaged at the joints.
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        const dx = line[b * 2] - line[a * 2], dz = line[b * 2 + 1] - line[a * 2 + 1];
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const cx = line[i * 2] + nx * offset, cz = line[i * 2 + 1] + nz * offset;
        const top = topAt(cx, cz);
        const half = RAIL_WIDTH / 2;
        const ring = [
          new THREE.Vector3(cx - nx * half, top - RAIL_HIGH, cz - nz * half),
          new THREE.Vector3(cx - nx * half, top, cz - nz * half),
          new THREE.Vector3(cx + nx * half, top, cz + nz * half),
          new THREE.Vector3(cx + nx * half, top - RAIL_HIGH, cz + nz * half),
        ];
        if (previous) {
          quad(previous[0], ring[0], ring[1], previous[1], rust);
          quad(previous[1], ring[1], ring[2], previous[2], steel);
          quad(previous[2], ring[2], ring[3], previous[3], rust);
        }
        previous = ring;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A seeded random number generator, so the bed is painted the same every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The bed's picture, across the track (x) by one repeat along it (y): grey-brown ballast stones,
 * and two weathered sleepers across it, darker at their ends, with a crack or two.
 */
function paintBed(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const rand = seeded(73);
  ctx.fillStyle = '#8f877c';
  ctx.fillRect(0, 0, width, height);
  // Ballast: small stones, lighter and darker.
  for (let k = 0; k < 2600; k++) {
    const shade = ['#a29a8e', '#7a7268', '#958b7d', '#6c655d', '#b1a99c'][Math.floor(rand() * 5)];
    ctx.fillStyle = shade;
    const r = 0.8 + rand() * 1.8;
    ctx.beginPath();
    ctx.ellipse(rand() * width, rand() * height, r, r * (0.6 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Two sleepers across the bed, 2.6 m long on a 3.2 m bed.
  const tieLength = (2.6 / BED_WIDTH) * width, tieWidth = (0.24 / BED_REPEAT) * height;
  for (const at of [0.25, 0.75]) {
    const x0 = (width - tieLength) / 2, y0 = at * height - tieWidth / 2;
    ctx.fillStyle = '#5e4a3a';
    ctx.fillRect(x0, y0, tieLength, tieWidth);
    // The grain: thin lighter and darker streaks along each sleeper.
    for (let k = 0; k < 9; k++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(130,108,86,0.55)' : 'rgba(52,40,32,0.5)';
      ctx.fillRect(x0 + rand() * tieLength * 0.3, y0 + rand() * tieWidth, tieLength * (0.4 + rand() * 0.5), 1);
    }
    // Weathered, darker ends.
    ctx.fillStyle = 'rgba(40,32,26,0.35)';
    ctx.fillRect(x0, y0, tieLength * 0.06, tieWidth);
    ctx.fillRect(x0 + tieLength * 0.94, y0, tieLength * 0.06, tieWidth);
  }
}

/** The bed's material: its picture, weeds through a disused line, snow in winter and the storybook finish. */
function bedMaterial(maxAnisotropy: number): THREE.MeshLambertMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  paintBed(canvas.getContext('2d')!, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  paintedFinish(material);
  patchShader(material, 'track-bed', (shader) => {
    shader.uniforms.uTrackSnow = SNOW_UNIFORM;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float trackWeeds;\nvarying float vTrackWeeds;\nvarying float vTrackAcross;\nvarying vec3 vTrackWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTrackWeeds = trackWeeds;\nvTrackAcross = uv.x;\nvTrackWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTrackSnow;
varying float vTrackWeeds;
varying float vTrackAcross;
varying vec3 vTrackWorld;
float trackHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float trackNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(trackHash(i), trackHash(i + vec2(1.0, 0.0)), f.x), mix(trackHash(i + vec2(0.0, 1.0)), trackHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  // A disused line: grass and weeds through the ballast in clumps, most along the edges.
  vec2 w = vTrackWorld.xz;
  float edge = abs(vTrackAcross - 0.5) * 2.0;
  float clump = trackNoise(w * 0.9) * 0.6 + trackNoise(w * 3.1 + 7.0) * 0.4;
  float weed = vTrackWeeds * smoothstep(0.62 - edge * 0.3, 0.7 - edge * 0.3, clump);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.55, 0.3) * (0.85 + 0.3 * trackNoise(w * 6.0)), weed);
  // Fade the ragged edges into the ground.
  diffuseColor.a *= 1.0 - smoothstep(0.86, 1.0, edge + (trackNoise(w * 2.0) - 0.5) * 0.2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uTrackSnow * 0.75);
}`);
  });
  material.transparent = true;
  material.depthWrite = false;
  return material;
}

/** The track, ready to add to the scene: its bed and its rails. */
export function buildRailTracks(map: Pick<MapData, 'rails' | 'roads'>, terrain: Terrain, maxAnisotropy = 1): THREE.Group {
  const group = new THREE.Group();
  group.name = 'rail-tracks';
  const lines = trackLines(map, terrain);
  if (!lines.length) return group;
  const bed = new THREE.Mesh(trackBedGeometry(lines, terrain), bedMaterial(maxAnisotropy));
  bed.name = 'track-bed';
  bed.renderOrder = 1;
  const railMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(railMaterial);
  const rails = new THREE.Mesh(railGeometry(lines, terrain, new StreetFinder(map.roads)), railMaterial);
  rails.name = 'rails';
  group.add(bed, rails);
  return group;
}
