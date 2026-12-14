import * as THREE from 'three';
import type { MapRoad } from './data';
import { paintedFinish } from './storybook';
import { patchShader } from './shaderPatch';
import { SNOW_UNIFORM } from './seasons';
import { MAIN, mainAt } from './streetTrees';

/**
 * Pine Street Plaza and its crossing. The plaza is the paved walk north of Main between the
 * Bridgeway building and its neighbour, from the sidewalk to the creek, where the pumpkin wall
 * goes up each October. Since the 2024 rebuild, a band of the same light concrete runs right
 * across Main where the plaza meets Pine Street. Measured from an aerial photo taken in April
 * 2025. See docs/decisions/0041-pine-street-plaza.md.
 */

/** The plaza's outline (x east, z south): from the creek bank to Main's north sidewalk, a little under each wall. */
export const PLAZA: readonly (readonly [number, number])[] = [
  [-148.0, 118.5],
  [-135.0, 118.5],
  [-136.3, 147.5],
  [-150.3, 147.5],
];
/** Where the concrete band runs across Main, by x (metres east): from just west of the plaza to Pine Street's far side. */
export const CROSSING = { fromX: -157.5, toX: -140 } as const;
/** One square of the scored paving (metres). */
export const PAVING_TILE = 2;
/** How far the plaza floats over the ground: under the sidewalk paving (0.015), so the sidewalk wins where they meet. */
const PLAZA_LIFT = 0.012;
/** How far the crossing floats over the ground: on the asphalt, under the painted crosswalks (0.38). */
export const CROSSING_LIFT = 0.365;

/** The plaza's surface, in strips from the creek to the sidewalk, following the ground. Texture coordinates are in paving tiles. */
export function plazaGeometry(groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const [nw, ne, se, sw] = PLAZA;
  const rows = Math.ceil(Math.max(sw[1] - nw[1], se[1] - ne[1]));
  const columns = 6;
  const points: [number, number][] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const left = lerp2(nw, sw, t), right = lerp2(ne, se, t);
    for (let c = 0; c <= columns; c++) points.push(lerp2(left, right, c / columns));
  }
  return grid(points, rows, columns, (x, z) => groundAt(x, z) + PLAZA_LIFT);
}

/** The band across Main: from curb to curb, along the street from `CROSSING.fromX` to `CROSSING.toX`, on the asphalt. */
export function crossingGeometry(roads: readonly MapRoad[], groundAt: (x: number, z: number) => number): THREE.BufferGeometry {
  const main = roads.filter((r) => r.n === MAIN && r.k !== 'path');
  const columns = 6;
  const points: [number, number][] = [];
  const step = 0.5;
  const rows = Math.round((CROSSING.toX - CROSSING.fromX) / step);
  for (let r = 0; r <= rows; r++) {
    const at = mainAt(main, CROSSING.fromX + r * step);
    if (!at) throw new Error('Main Street does not reach the Pine Street crossing');
    // Across the street, from the north curb to the south curb.
    let nx = at.dz, nz = -at.dx;
    if (nz > 0) {
      nx = -nx;
      nz = -nz;
    }
    for (let c = 0; c <= columns; c++) {
      const out = at.width / 2 - (at.width * c) / columns;
      points.push([at.x + nx * out, at.z + nz * out]);
    }
  }
  return grid(points, rows, columns, (x, z) => groundAt(x, z) + CROSSING_LIFT);
}

/** The point `t` of the way from a to b. */
export function lerp2(a: readonly [number, number], b: readonly [number, number], t: number): [number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * A grid of points (rows × columns cells, row by row) as an upward-facing surface. Its paving tiles
 * are world-aligned, `PAVING_TILE` metres square, unless `tileAt` lays them some other way.
 */
export function grid(
  points: readonly [number, number][],
  rows: number,
  columns: number,
  heightAt: (x: number, z: number) => number,
  tileAt: (x: number, z: number) => [number, number] = (x, z) => [x / PAVING_TILE, z / PAVING_TILE],
): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const [x, z] of points) {
    positions.push(x, heightAt(x, z), z);
    uvs.push(...tileAt(x, z));
  }
  const at = (r: number, c: number) => r * (columns + 1) + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const a = at(r, c), b = at(r, c + 1), d = at(r + 1, c), e = at(r + 1, c + 1);
      // Wound so each triangle faces up, whichever way the rows run.
      const [ax, az] = points[a], [bx, bz] = points[b], [dx, dz] = points[d];
      const up = (bx - ax) * (dz - az) - (bz - az) * (dx - ax) < 0;
      if (up) indices.push(a, b, d, b, e, d);
      else indices.push(a, d, b, b, d, e);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const CONCRETE = '#cfc7b7';
const JOINT = '#a69d8c';

/** One square of light concrete, softly mottled, with a score line round it. */
export function paintPlazaPaving(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.fillStyle = CONCRETE;
  ctx.fillRect(0, 0, size, size);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 90; k++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,252,244,0.12)' : 'rgba(120,110,95,0.07)';
    const r = (0.05 + rand() * 0.12) * size;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, r * 1.5, r, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = JOINT;
  const joint = Math.max(2, Math.round(size / 160));
  ctx.fillRect(0, 0, size, joint);
  ctx.fillRect(0, 0, joint, size);
}

/** Pine Street Plaza and the concrete band across Main, ready to add to the scene. */
export function buildPinePlaza(roads: readonly MapRoad[], groundAt: (x: number, z: number) => number, maxAnisotropy = 1): THREE.Group {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  paintPlazaPaving(canvas.getContext('2d')!, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  const paving = (name: string, snow: number, offset: number) => {
    const material = new THREE.MeshLambertMaterial({ map: texture, polygonOffset: offset !== 0, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
    paintedFinish(material);
    patchShader(material, name, (shader) => {
      shader.uniforms.uPlazaSnow = SNOW_UNIFORM;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uPlazaSnow;')
        .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uPlazaSnow * ${snow.toFixed(2)});`);
    });
    return material;
  };
  const group = new THREE.Group();
  group.name = 'pine-street-plaza';
  const plaza = new THREE.Mesh(plazaGeometry(groundAt), paving('plaza-snow', 0.7, 0));
  plaza.name = 'pine-plaza';
  // On the street, the band sits over the asphalt but under the crosswalk paint.
  const crossing = new THREE.Mesh(crossingGeometry(roads, groundAt), paving('plaza-crossing-snow', 0.5, -2));
  crossing.name = 'pine-crossing';
  group.add(plaza, crossing);
  return group;
}
