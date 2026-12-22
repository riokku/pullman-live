import type * as THREE from 'three';
import type { CarSpec } from './carKit';
import { Skin, type Point } from './carSurfaces';

/**
 * A storybook car's body under its windows (`carKit.ts`, decision 0196): one plump skin drawn
 * across the car at a row of places along it, wings swelling over the wheels, real openings for
 * the wheels, and soft rounded ends. The seams, trim and checks are laid on it with `BodyShape`,
 * which knows where its surface is.
 */

/** How finely the body is drawn. */
export interface BodyDetail {
  /** Panels round each wheel arch. */
  arch: number;
  /** How far round each end's curve the places along it are (degrees). */
  ends: readonly number[];
  section: 'fine' | 'coarse';
}

/** On a car you drive, the longest a panel is along and across the body (metres): the shorter, the better it takes a dent. */
const DENTS = 0.3;

/** Where the body's surface is. */
export interface BodyShape {
  archRadius: number;
  /** The top of the flat front of the nose. */
  noseTop: number;
  /** Half the body's width at height `y`, `z` along it. */
  sideAt(y: number, z: number): number;
  /** Where the doors' edges are along the car, front to back. */
  doors: number[];
  /** Each seam: where along the car, and whether it runs up the sides or over the top. */
  seams: Seam[];
  /** A seam as a thin line lying on the body. */
  seamOn(seam: Seam): THREE.BufferGeometry;
}
export interface Seam { z: number; over: 'sides' | 'top' }

export interface Body {
  shape: BodyShape;
  shell: THREE.BufferGeometry;
  /** The rolled lips round the wheel arches. */
  lips: THREE.BufferGeometry;
  /** The dark insides of the wheel arches. */
  wells: THREE.BufferGeometry;
  /** The flat underside. */
  under: THREE.BufferGeometry;
  /** A pickup's bed, sunk into the body. */
  bed?: THREE.BufferGeometry;
}

/** The bottom of the sides (metres up). */
const SILL = 0.3;
/** How far a wheel arch clears its tyre. */
const ARCH_CLEAR = 0.05;
/** How far the wells reach in from the sides, to hide behind the wheels. */
const WELL = 0.42;
/** How deep a pickup's bed is under its sides, and how high its rails stand over the body. */
const BED_DEEP = 0.34;
const RAIL = 0.1;
/** The sides' roundness where they turn in over the top. */
const SHOULDER = 0.08;

const smooth = (x: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Builds the body of `spec`, with its axles `axleY` up. */
export function carBody(spec: CarSpec, axleY: number, detail: BodyDetail): Body {
  const { length, width, belt, wheel, axles, cabin, pillar } = spec;
  const front = length / 2, back = -length / 2, half = width / 2;
  const archRadius = wheel + ARCH_CLEAR;
  const cowl = cabin[0][0], tail = cabin[3][0];
  const bedFront = spec.bed, bedBack = back + 0.12;
  const inBed = (z: number) => bedFront !== undefined && z <= bedFront + 1e-6 && z >= bedBack - 1e-6;

  // How far round the curve at either end `z` is: 0 where it starts, up to 1 at the flat face.
  const lastTurn = (detail.ends[detail.ends.length - 1] * Math.PI) / 180;
  const roundFront = 0.42, roundBack = bedFront === undefined ? 0.36 : 0.12;
  /** 1 less the cosine of the angle round the end's curve, for a nose that turns in more and more. */
  const curl = (z: number) => {
    const [reach, round] = z > 0 ? [front - z, roundFront] : [z - back, roundBack];
    if (reach >= round) return 0;
    return 1 - Math.sqrt(Math.max(0, 1 - ((1 - reach / round) * Math.sin(lastTurn)) ** 2));
  };
  const endsAt = detail.ends.map((degrees) => Math.sin((degrees * Math.PI) / 180) / Math.sin(lastTurn));

  const halfAt = (z: number) => half - curl(z) * (z > 0 || bedFront === undefined ? 0.17 : 0.06);
  /** The bonnet and boot along the middle: falling gently to each end, then rolling over. */
  const topAt = (z: number) => {
    if (z > cowl) return belt - 0.06 * smooth(z, cowl, front) - curl(z) * 0.2;
    if (bedFront !== undefined) return z < bedFront + 0.09 ? belt + RAIL * (1 - smooth(z, bedFront, bedFront + 0.09)) - curl(z) * 0.05 : belt;
    return z < tail ? belt - 0.05 * smooth(-z, -tail, front) - curl(z) * 0.2 : belt;
  };
  // The wings swell up over the wheels, enough to cover the arch.
  const swell = Math.max(0.05, axleY + archRadius + 0.12 - belt);
  const wing = (z: number) => Math.max(...axles.map((at) => {
    const t = Math.abs(z - at) / (archRadius + 0.3);
    return t >= 1 ? 0 : Math.cos((t * Math.PI) / 2) ** 1.5;
  }));
  const edgeAt = (z: number) => Math.max(topAt(z), belt + swell * wing(z) - curl(z) * 0.2 - (z > cowl ? 0.06 * smooth(z, cowl, front) : 0) * (1 - wing(z)));

  const sideAt = (y: number, z: number) => {
    const f = (y - SILL) / (belt - SILL);
    const tuck = f < 0.62 ? 0.075 * ((0.62 - f) / 0.62) ** 2 : 0.02 * ((f - 0.62) / 0.38) ** 2;
    return halfAt(z) - tuck;
  };
  const bottomAt = (z: number) => {
    for (const at of axles) {
      if (Math.abs(z - at) > archRadius - 1e-4) continue;
      // On the arch as it's drawn: straight from one corner of it to the next.
      const step = Math.PI / detail.arch, from = Math.floor(Math.acos((z - at) / archRadius) / step + 1e-6) * step;
      const [z0, z1] = [from, from + step].map((angle) => at + archRadius * Math.cos(angle));
      const [y0, y1] = [from, from + step].map((angle) => axleY + archRadius * Math.sin(angle));
      return y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
    }
    return SILL + curl(z) * 0.05;
  };

  /** Half the body cut across at `z`, from the bottom of its side up and over to the middle of the top. */
  const section = (z: number, bottom = bottomAt(z)): [x: number, y: number][] => {
    const edge = edgeAt(z), top = topAt(z);
    const shoulder = edge - SHOULDER;
    // (Every cut has a point level with the axles, so the sides meet the arches without a gap.)
    const level = Math.max(bottom, axleY);
    const sides = [bottom, level, (level + shoulder) / 2, shoulder].map((y): [number, number] => [sideAt(y, z), y]);
    const x = sides[3][0];
    const over: [number, number][] = [
      [x - SHOULDER * 0.293, shoulder + SHOULDER * 0.707],
      [x - SHOULDER, edge],
      [x - SHOULDER - 0.09, Math.min(edge, top - 0.012)],
      [0, top],
    ];
    const all = [...sides, ...over];
    return detail.section === 'fine' ? all : [0, 1, 3, 5, 6, 7].map((i) => all[i]);
  };
  /** Which point of a section the wings stop at and the bonnet, bed or cabin floor starts. */
  const inner = detail.section === 'fine' ? 6 : 4;
  const ring = (z: number, bottom?: number): Point[] => {
    const right = section(z, bottom);
    return [...right.map(([x, y]): Point => [x, y, z]), ...right.slice(0, -1).reverse().map(([x, y]): Point => [-x, y, z])];
  };

  // The doors: from under the windscreen to the pillar, and on to just ahead of the back wheel (a pickup has one a side).
  const frontDoor = Math.min(cowl - 0.1, axles[0] - archRadius - 0.1);
  const backDoor = Math.max(axles[1] + archRadius + 0.08, tail + 0.12);
  const doors = bedFront === undefined ? [frontDoor, pillar, ...(pillar - backDoor > 0.4 ? [backDoor] : [])] : [frontDoor, bedFront + 0.2];
  const seams: Seam[] = doors.map((z) => ({ z, over: 'sides' }));
  seams.push({ z: cowl + 0.09, over: 'top' });
  if (bedFront === undefined && tail - 0.1 > back + roundBack) seams.push({ z: tail - 0.07, over: 'top' });

  // Every place along the car the body is cut across, back to front.
  const places = new Set<number>();
  const place = (z: number) => places.add(Math.round(z * 1e4) / 1e4);
  for (const t of endsAt) { place(back + roundBack * (1 - t)); place(front - roundFront * (1 - t)); }
  for (const at of axles) {
    for (let i = 0; i <= detail.arch; i++) place(at + archRadius * Math.cos((Math.PI * i) / detail.arch));
  }
  place(cowl);
  place(tail);
  if (bedFront !== undefined) for (const z of [bedFront, bedFront + 0.09, bedBack]) place(z);
  if (detail.section === 'fine') for (const seam of seams) place(seam.z);
  if (spec.open) {
    const ends = [...places].sort((p, q) => p - q);
    ends.slice(1).forEach((z, i) => {
      const pieces = Math.ceil((z - ends[i]) / DENTS);
      for (let k = 1; k < pieces; k++) place(ends[i] + ((z - ends[i]) * k) / pieces);
    });
  }
  const sorted = [...places].sort((p, q) => p - q);
  // Where an arch starts, the side ends twice: at the sill, and straight above it level with the axle.
  const isArchEnd = (z: number) => axles.some((a) => Math.abs(Math.abs(z - a) - archRadius) < 1e-4);
  const at = sorted.flatMap((z) => (isArchEnd(z) ? [z, z] : [z]));

  const shell = new Skin(), under = new Skin();
  const rings = at.map((z, i) => {
    const underArch = isArchEnd(z) && axles.some((a) => Math.abs((at[i - 1] === z ? at[i + 1] : at[i - 1]) - a) < archRadius - 1e-4);
    return ring(z, underArch ? axleY : undefined);
  });
  const count = rings[0].length;
  for (let i = 0; i + 1 < at.length; i++) {
    if (at[i] === at[i + 1]) continue;
    const z = (at[i] + at[i + 1]) / 2;
    // Nothing is drawn under the cabin, or over a pickup's bed.
    const covered = inBed(at[i]) && inBed(at[i + 1]) || (at[i] >= tail - 1e-3 && at[i + 1] <= cowl + 1e-3);
    if (covered) {
      shell.stretch(rings[i].slice(0, inner + 1), rings[i + 1].slice(0, inner + 1));
      shell.stretch(rings[i].slice(count - inner - 1), rings[i + 1].slice(count - inner - 1));
    } else {
      shell.stretch(rings[i], rings[i + 1]);
    }
    // The underside, as far as the wheel wells.
    const overWheel = axles.some((a) => Math.abs(z - a) < archRadius);
    const x = (k: number) => (overWheel ? half - WELL : rings[k][0][0]), y = (k: number) => (overWheel ? SILL : rings[k][0][1]);
    under.quad([x(i), y(i), at[i]], [-x(i), y(i), at[i]], [-x(i + 1), y(i + 1), at[i + 1]], [x(i + 1), y(i + 1), at[i + 1]], [0, 9, z]);
  }
  // The flat face at each end, in rows from side to side.
  for (const z of [at[0], at[at.length - 1]]) {
    const across = spec.open ? 6 : 1;
    const rows = section(z).map(([x, y]) => Array.from({ length: across + 1 }, (_, i): Point => [x - (2 * x * i) / across, y, z]));
    for (let i = 0; i + 1 < rows.length; i++) shell.band(rows[i], rows[i + 1], [0, 0.5, 0]);
  }

  const lips = new Skin(), wells = new Skin();
  for (const axle of axles) {
    // Straight up from the sill to the axle's height, round over the wheel, and down again.
    const last = detail.arch + 2;
    for (const side of [1, -1]) {
      const spot = (i: number, radius: number, out: number): Point => {
        const angle = Math.PI * Math.min(1, Math.max(0, (i - 1) / detail.arch));
        const z = axle + radius * Math.cos(angle), rise = Math.min(1, i, last - i);
        const y = SILL + (axleY - SILL) * rise + radius * Math.sin(angle);
        return [side * (sideAt(Math.min(y, edgeAt(z) - SHOULDER), z) + out), y, z];
      };
      const deep = (i: number): Point => { const [, y, z] = spot(i, archRadius, 0); return [side * (half - WELL), Math.min(y, topAt(z) - 0.05), z]; };
      const hub: Point = [side * half, axleY, axle];
      const arc = Array.from({ length: last + 1 }, (_, i) => i);
      for (const i of arc.slice(1)) {
        // The well faces in towards the wheel: away from a spot straight out through its roof.
        const [, y, z] = spot(i - 0.5, archRadius * 2, 0);
        wells.quad(spot(i - 1, archRadius, 0), spot(i, archRadius, 0), deep(i), deep(i - 1), [side * (half - WELL / 2), y, z]);
        const middle = spot(i - 0.5, archRadius + 0.025, -0.06);
        const profile = (k: number) => [spot(k, archRadius + 0.062, -0.006), spot(k, archRadius + 0.03, 0.032), spot(k, archRadius - 0.01, -0.004)];
        lips.band(profile(i - 1), profile(i), middle);
      }
      wells.fill(arc.map(deep), [0, hub[1], hub[2]]);
    }
  }

  let bed: THREE.BufferGeometry | undefined;
  if (bedFront !== undefined) {
    const skin = new Skin(), floor = belt - BED_DEEP;
    const edges = at.filter((z) => z >= bedBack - 1e-6 && z <= bedFront + 1e-6);
    const rail = (z: number, side: number): Point => { const [x, y] = section(z)[inner]; return [side * x, y, z]; };
    const low = (z: number, side: number): Point => [rail(z, side)[0], floor, z];
    for (const side of [1, -1]) {
      for (let i = 0; i + 1 < edges.length; i++) skin.quad(rail(edges[i], side), rail(edges[i + 1], side), low(edges[i + 1], side), low(edges[i], side), [side * 9, belt, edges[i]]);
      // The top of the wheel well, showing as a box in the corner of the bed.
      const z0 = axles[1] - archRadius - 0.02, z1 = axles[1] + archRadius + 0.02, y = axleY + archRadius + 0.02, x = side * (half - WELL - 0.02);
      const [p, q] = [Math.max(z0, bedBack), Math.min(z1, bedFront)];
      const wall = side * half * 0.9, middle: Point = [wall, floor, (p + q) / 2];
      skin.quad([x, y, p], [x, y, q], [wall, y, q], [wall, y, p], middle);
      skin.quad([x, y, p], [x, y, q], [x, floor, q], [x, floor, p], middle);
      for (const z of [p, q]) skin.quad([x, y, z], [wall, y, z], [wall, floor, z], [x, floor, z], middle);
    }
    for (const [z, away] of [[bedFront, 9], [bedBack, -9]]) skin.quad(rail(z, 1), rail(z, -1), low(z, -1), low(z, 1), [0, belt, away]);
    skin.quad(low(bedFront, 1), low(bedFront, -1), low(bedBack, -1), low(bedBack, 1), [0, -9, 0]);
    bed = skin.geometry(30);
  }

  const seamOn = ({ z, over }: Seam) => {
    const skin = new Skin(), points = section(z), wide = 0.011, out = 0.004;
    const run = over === 'sides' ? [points.slice(0, 5), points.slice(0, 5).map(([x, y]): [number, number] => [-x, y])]
      : [[...points.slice(5), ...points.slice(5, -1).reverse().map(([x, y]): [number, number] => [-x, y])]];
    for (const line of run) {
      const lifted = (dz: number) => line.map(([x, y]): Point => (over === 'sides' ? [x + Math.sign(x) * out, y, z + dz] : [x, y + out + 0.002, z + dz]));
      skin.band(lifted(-wide), lifted(wide), [0, 0.3, z]);
    }
    return skin.geometry(60);
  };

  return {
    shape: { archRadius, noseTop: topAt(front), sideAt, doors, seams, seamOn },
    shell: shell.geometry(42),
    lips: lips.geometry(70),
    wells: wells.geometry(30),
    under: under.geometry(30),
    bed,
  };
}
