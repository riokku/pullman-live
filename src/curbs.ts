import * as THREE from 'three';
import type { MapData, MapRoad } from './data';
import { directionAt, distanceToSegment, SpatialGrid, stretchGrid } from './lines';
import { ConcreteSweep, paintedConcrete } from './paintedConcrete';
import { PALETTE } from './palette';
import { densify, streetStrip } from './ribbons';
import { paintedFinish } from './storybook';
import type { CornerFinder } from './roundCorners';
import type { Terrain } from './terrain';
import { insideBulbs, type Bulb } from './turningCircles';

/**
 * Curbs and sidewalks along Pullman's streets. In town, aerial photos show a
 * concrete curb along each side of a street with a sidewalk: right behind the
 * curb downtown, or past a strip of grass in the neighbourhoods. Out of town,
 * streets have gravel shoulders and no curb. 1 unit = 1 m.
 */

/** What's along one side of a street: a sidewalk beside the curb (y), a curb and its own sidewalk path past the grass (s), or neither (n). */
export type Side = 'y' | 's' | 'n';
export interface StreetSides { left: Side; right: Side }

/** A curb stands this high above the street, and is this wide on top (metres)... */
export const CURB_HEIGHT = 0.15;
export const CURB_WIDTH = 0.25;
/** Curbs are cast in lengths this long, with a joint between (metres). */
const CURB_LENGTH = 3;
/** A curb's front foot reaches this far below the street, and its back foot this far into the land behind (metres). */
const CURB_SINK = { front: 0.02, back: 0.05 };
/** Where the street runs above the land beside it, the curb's back is a low wall: one at least this tall gets its ends closed (metres). */
const CLOSE_ENDS_FROM = 0.3;
/** How high above the land each kind of street's strip floats (as `roads.ts` draws them). */
export const ROAD_LIFT: Record<MapRoad['k'], number> = { path: 0, service: 0.25, minor: 0.29, major: 0.33 };
/** Round a dead-end street's bulb, the curb bends every this many metres. */
const BULB_CURB_STEP = 1;
/** Along a street, a curb is checked for streets crossing it this often (metres): less than the narrowest is wide. */
const CHECK_EVERY = 2;
/** It's broken where it's this far inside another street (metres), not where it only runs along its edge, and cut off right at that street's edge. */
const WELL_INSIDE = 0.2, AT_EDGE = 0.02;
/** A street's edge is drawn cutting this far across the inside of its own gentle bends (metres), and its curb with it. */
const OWN_BEND = 0.3;
/** At a rounded corner, a street's own edge may bend this far from the straight line the corner is drawn along (metres). */
const ALONG_BEND = 1;
/** An untagged side is guessed every this many metres along the street... */
const SAMPLE_EVERY = 10;
/** ...a sidewalk path within this range out from the street's middle counts as its own... */
const ALONGSIDE = [4, 7, 10, 13];
/** ...if it's near at this share of the points along it. */
const ALONGSIDE_SHARE = 0.4;
/** A side with at least one building per this many metres of street, within `HOMES_WITHIN` of its middle, is in town and has a sidewalk. */
const METRES_PER_HOME = 40;
const HOMES_WITHIN = 45;

/**
 * Each street's sides (null for paths and service roads): as OpenStreetMap tags them, and where
 * it doesn't, guessed. A sidewalk path mapped alongside means a curb and that path; otherwise a
 * side lined with buildings is in town, with a curb and sidewalk; otherwise it's country road.
 */
export function streetSides(map: Pick<MapData, 'roads' | 'buildings'>): (StreetSides | null)[] {
  const sidewalks = stretchGrid(map.roads.flatMap((r, owner) => (r.f ? [{ p: r.p, half: 2.5, owner }] : [])), 20);
  const homes = new SpatialGrid<{ x: number; z: number; id: number }>(HOMES_WITHIN);
  map.buildings.forEach((b, id) => {
    let x = 0, z = 0;
    for (let i = 0; i < b.p.length; i += 2) { x += b.p[i]; z += b.p[i + 1]; }
    x /= b.p.length / 2; z /= b.p.length / 2;
    homes.add(x, z, x, z, { x, z, id });
  });
  return map.roads.map((road) => {
    if (road.k !== 'minor' && road.k !== 'major') return null;
    const tagged = road.sw ?? '??';
    const guess = (side: -1 | 1, letter: string): Side => (letter === 'y' || letter === 's' || letter === 'n' ? letter : guessSide(road, side, sidewalks, homes));
    return { left: guess(-1, tagged[0]), right: guess(1, tagged[1]) };
  });
}

function guessSide(road: MapRoad, side: -1 | 1, sidewalks: SpatialGrid<{ x0: number; z0: number; x1: number; z1: number; half: number }>, homes: SpatialGrid<{ x: number; z: number; id: number }>): Side {
  const line = densify(road.p, SAMPLE_EVERY);
  const n = line.length / 2;
  let alongside = 0, length = 0;
  const seen = new Set<number>();
  for (let i = 0; i < n; i++) {
    const x = line[i * 2], z = line[i * 2 + 1];
    if (i > 0) length += Math.hypot(x - line[i * 2 - 2], z - line[i * 2 - 1]);
    const { dx, dz } = directionAt(line, i);
    const ox = -dz * side, oz = dx * side;
    const near = ALONGSIDE.some((d) => {
      const px = x + ox * d, pz = z + oz * d;
      return sidewalks.at(px, pz).some((s) => distanceToSegment(px, pz, s.x0, s.z0, s.x1, s.z1) < s.half);
    });
    if (near) alongside++;
    for (const h of homes.at(x, z).concat(homes.at(x + ox * HOMES_WITHIN * 0.6, z + oz * HOMES_WITHIN * 0.6))) {
      const away = (h.x - x) * ox + (h.z - z) * oz;
      if (away > 0 && Math.hypot(h.x - x, h.z - z) < HOMES_WITHIN) seen.add(h.id);
    }
  }
  if (alongside >= Math.max(1, n * ALONGSIDE_SHARE)) return 's';
  return seen.size >= Math.max(1, length / METRES_PER_HOME) ? 'y' : 'n';
}

/** A point along a street's edge: where, the way out from the street (unit), and the height of the street there. */
interface CurbPlace { x: number; z: number; nx: number; nz: number; street: number }

/** The place `t` of the way (0 to 1) from `a` to `b`. */
function between(a: CurbPlace, b: CurbPlace, t: number): CurbPlace {
  const mix = (from: number, to: number) => from + (to - from) * t;
  const nx = mix(a.nx, b.nx), nz = mix(a.nz, b.nz), len = Math.hypot(nx, nz) || 1;
  return { x: mix(a.x, b.x), z: mix(a.z, b.z), nx: nx / len, nz: nz / len, street: mix(a.street, b.street) };
}

/**
 * A curb's places with a gap (null) wherever it's `broken`, cut right where each gap starts and
 * ends. Looked at every `CHECK_EVERY`, not only at the places themselves: they can be further apart
 * than a street is wide, and the curb would run straight across it.
 */
function breakCurb(places: readonly CurbPlace[], broken: (place: CurbPlace, within: number) => boolean): (CurbPlace | null)[] {
  const out: (CurbPlace | null)[] = [];
  let was: CurbPlace | null = null, wasBroken = false;
  places.forEach((place, i) => {
    const from = places[i - 1];
    const parts = from ? Math.max(1, Math.ceil(Math.hypot(place.x - from.x, place.z - from.z) / CHECK_EVERY)) : 1;
    for (let k = 1; k <= parts; k++) {
      const at = k === parts ? place : between(from, place, k / parts), atBroken = broken(at, WELL_INSIDE);
      if (was && atBroken !== wasBroken) {
        // Halve the way to the edge of the gap until it's within a few centimetres.
        let clear = wasBroken ? at : was, gone = wasBroken ? was : at;
        for (let n = 0; n < 6; n++) {
          const middle = between(clear, gone, 0.5);
          if (broken(middle, AT_EDGE)) gone = middle;
          else clear = middle;
        }
        out.push(...(wasBroken ? [null, clear] : [clear, null]));
      }
      if (k === parts && !atBroken) out.push(at);
      was = at;
      wasBroken = atBroken;
    }
  });
  return out;
}

/**
 * Curbs along the streets' edges (not on bridges, whose railings `bridges.ts` draws), broken
 * where another street, a driveway or an alley meets them, and where `pavedOver` says a scrap of
 * ground between streets is really road (`crossingIslands.ts`). At a rounded corner they're broken
 * where its curve starts, and a curved curb joins them.
 */
export function buildCurbs(...args: Parameters<typeof curbGeometry>): THREE.Mesh {
  return curbMesh(curbGeometry(...args));
}

/** The curbs, ready to add to the scene. */
export function curbMesh(geometry: THREE.BufferGeometry): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, curbMaterial());
  mesh.name = 'curbs';
  return mesh;
}

/** Works out the curbs' shape. */
export function curbGeometry(map: Pick<MapData, 'roads'>, terrain: Terrain, sides: readonly (StreetSides | null)[], bulbs: readonly Bulb[] = [], pavedOver: (x: number, z: number) => boolean = () => false, round?: { corners: CornerFinder; streetTop: (x: number, z: number) => number }): THREE.BufferGeometry {
  const streets = stretchGrid(map.roads.flatMap((r, owner) => (r.k === 'path' ? [] : [{ p: r.p, half: r.w / 2, owner }])));
  // Inside another street's surface (not just touching its edge, as where one stretch of a street meets the next),
  // or its own where it comes round in a loop to meet itself, or inside a sharp bend.
  const onOtherStreet = (x: number, z: number, owner: number, within = WELL_INSIDE) =>
    streets.at(x, z).some((s) => distanceToSegment(x, z, s.x0, s.z0, s.x1, s.z1) < s.half - (s.owner === owner ? OWN_BEND : within));
  const inBulb = insideBulbs(bulbs);
  const sweep = new ConcreteSweep();
  map.roads.forEach((road, owner) => {
    const s = sides[owner];
    if (!s || road.b === 1) return;
    const line = densify(road.p, terrain.step / 2);
    const lift = ROAD_LIFT[road.k];
    // The street's own edges, as roads.ts draws it (lifted clear of folds in the ground).
    const strip = streetStrip(terrain, road.p, road.w);
    for (const side of [-1, 1] as const) {
      if ((side < 0 ? s.left : s.right) === 'n') continue;
      const places: CurbPlace[] = [];
      for (let i = 0; i < line.length / 2; i++) {
        const { dx, dz } = directionAt(line, i);
        const nx = -dz * side, nz = dx * side;
        places.push({ x: line[i * 2] + nx * road.w / 2, z: line[i * 2 + 1] + nz * road.w / 2, nx, nz, street: strip.ys[i * strip.rows + (side < 0 ? 0 : strip.rows - 1)] + lift });
      }
      const broken = ({ x, z, nx, nz }: CurbPlace, within: number) => onOtherStreet(x, z, owner, within) || onOtherStreet(x + nx * CURB_WIDTH, z + nz * CURB_WIDTH, owner, within) || inBulb(x, z, -0.05) || pavedOver(x, z) || !!round?.corners.at(x, z, 0.02, ALONG_BEND);
      const sections = breakCurb(places, broken).map((place) => {
        if (!place) return null;
        const { x: ex, z: ez, nx, nz, street } = place;
        const ox = ex + nx * CURB_WIDTH, oz = ez + nz * CURB_WIDTH;
        const top = Math.max(street + CURB_HEIGHT, terrain.heightAt(ox, oz) + 0.05);
        // Street side, top, and the back down into the ground.
        return [[ex, street - CURB_SINK.front, ez], [ex, top, ez], [ox, top, oz], [ox, terrain.heightAt(ox, oz) - CURB_SINK.back, oz]];
      });
      sweep.add(sections, CURB_SINK, CLOSE_ENDS_FROM);
    }
  });
  // Round each rounded corner, from one street's curb to the other's.
  if (round) for (const c of round.corners.corners) {
    if (!c.curb) continue;
    sweep.add(round.corners.curve(c, c.r).map(({ x, z, ux, uz }) => {
      const ox = x - ux * CURB_WIDTH, oz = z - uz * CURB_WIDTH;
      // (The street's top just inside its edge.)
      const street = round.streetTop(x + ux * 0.02, z + uz * 0.02);
      const top = Math.max(street + CURB_HEIGHT, terrain.heightAt(ox, oz) + 0.05);
      return [[x, street - CURB_SINK.front, z], [x, top, z], [ox, top, oz], [ox, terrain.heightAt(ox, oz) - CURB_SINK.back, oz]];
    }), CURB_SINK, CLOSE_ENDS_FROM);
  }
  // Round each dead-end street's bulb, broken where a street or a service road comes in.
  for (const b of bulbs) {
    if (!b.curb) continue;
    const lift = ROAD_LIFT[b.kind] + 0.01;
    const steps = Math.ceil((Math.PI * 2 * b.r) / BULB_CURB_STEP);
    const sections: (number[][] | null)[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const ux = Math.cos(a), uz = Math.sin(a);
      const ex = b.x + ux * b.r, ez = b.z + uz * b.r;
      const ox = b.x + ux * (b.r + CURB_WIDTH), oz = b.z + uz * (b.r + CURB_WIDTH);
      if (onOtherStreet(ex, ez, -1) || onOtherStreet(ox, oz, -1)) {
        sections.push(null);
        continue;
      }
      const street = terrain.heightAt(ex, ez) + lift;
      const top = Math.max(street + CURB_HEIGHT, terrain.heightAt(ox, oz) + 0.05);
      sections.push([[ex, street - CURB_SINK.front, ez], [ex, top, ez], [ox, top, oz], [ox, terrain.heightAt(ox, oz) - CURB_SINK.back, oz]]);
    }
    sweep.add(sections, CURB_SINK, CLOSE_ENDS_FROM);
  }
  return sweep.geometry();
}

/** A curb's painted concrete. */
export function curbMaterial(): THREE.Material {
  const material = new THREE.MeshLambertMaterial({ color: PALETTE.curb, flatShading: true, side: THREE.DoubleSide });
  paintedFinish(material);
  paintedConcrete(material, { length: CURB_LENGTH, width: CURB_WIDTH });
  return material;
}
