import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData, MapRoad } from './data';
import type { Terrain } from './terrain';
import { paintedFinish } from './storybook';
import { glowsAtNight } from './lampPosts';
import { SNOW_UNIFORM } from './seasons';
import { patchShader } from './shaderPatch';
import { hasBalustrade, WALK_KERB, walkProfile, walksOn } from './bridgeWalks';
import { crossingsOf, entersBuilding, flightDown, isRing, overpassProfile, profileAt, ringAsSpan, type Crossing, type Flight } from './overpasses';

/** The parts each bridge is built from, repeated and stretched along it (built in `bridgeKit.ts`). */
export const BRIDGE_PIECES = ['road_rail', 'foot_rail', 'road_deck', 'foot_deck', 'abutment', 'pier', 'walk_rail', 'walk_deck', 'step', 'side_walk', 'kerb', 'balustrade', 'pillar'] as const;
export type BridgePiece = (typeof BRIDGE_PIECES)[number];
export type BridgePieces = Record<BridgePiece, THREE.BufferGeometry>;

/** How long each railing and deck part is as modelled (metres). */
export const PIECE_LENGTH = 3;

/** How far above the land a footbridge's deck sits at its ends (just over the trails laid on the ground). */
const FOOT_DECK_LIFT = 0.12;
/** Footbridges are drawn at least this wide (metres), however narrow the path. */
const FOOT_MIN_WIDTH = 2;
/** How high above the land a road's strip floats, by kind (as `roads.ts` draws it). */
const ROAD_LIFT = { service: 0.25, minor: 0.29, major: 0.33 };
/** A road's strip lies this far over the deck (metres). */
const SURFACE = 0.02;
/** How far a walk slopes down to the sidewalk off a bridge's end (metres), and how high the sidewalk lies there. */
const RAMP_RUN = 3;
const SIDEWALK_TOP = 0.1;
/** Where the land drops away more than this off a bridge's end (metres), the sidewalk turns the corner there instead, and no slope is drawn. */
const STEEPEST_RAMP = 0.6;
/** How far in from a bridge's end its lantern pillars stand (metres). */
const PILLAR_IN = 0.7;
/** The balustrade carries on from its downtown pillar to the corner of Porchlight Pizza, as in photos. */
const WING_TO = { x: -188.5, z: 76 };
/** A pier goes under long bridges about this often (metres). */
const PIER_EVERY = 14;
/** How far beside a road bridge buses and route lines still count as on it (metres). */
const ROUTE_MARGIN = 5;
/**
 * Some of Pullman Transit's route lines cut a corner across a creek beside a bridge. Within this far
 * beyond that margin they ease down from the deck to the land, rather than dropping into the creek bed (metres).
 */
const ROUTE_FADE = 12;
/**
 * How each bridge is dressed: a road bridge's cream parapets; a footbridge's planks and green
 * railings over a creek; a campus overpass's concrete walk and steel railings over a street;
 * a wide plaza bridge's concrete walk between parapets (decision 0128).
 */
export type BridgeStyle = 'road' | 'plank' | 'overpass' | 'plaza';
/** How deep each style's deck reaches below its top. */
const DECK_DEPTH: Record<BridgeStyle, number> = { road: 0.95, plank: 0.5, overpass: 0.7, plaza: 0.7 };
const DECK_PIECE: Record<BridgeStyle, BridgePiece> = { road: 'road_deck', plank: 'foot_deck', overpass: 'walk_deck', plaza: 'walk_deck' };
const RAIL_PIECE: Record<BridgeStyle, BridgePiece> = { road: 'road_rail', plank: 'foot_rail', overpass: 'walk_rail', plaza: 'road_rail' };
/** How far out from the deck's surface each style's railings stand, and how much wider than it the deck is drawn. */
const RAIL_OUT: Record<BridgeStyle, number> = { road: 0.15, plank: 0.03, overpass: 0.05, plaza: 0.15 };
const DECK_EXTRA: Record<BridgeStyle, number> = { road: 0.6, plank: 0.1, overpass: 0.2, plaza: 0.6 };
/** A plaza bridge mapped as a ring of walks: each walk's width, either side of the middle it rings. */
const PLAZA_WALK = 2;

/** One part placed on the map: where, which way along (radians, like `atan2(dx, dz)`), its slope and stretch. */
export interface Placement {
  piece: BridgePiece;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** tilt up along the bridge (radians) */
  pitch: number;
  /** stretch across, up and along */
  sx: number;
  sy: number;
  sz: number;
}

/** A short slope from the end of a bridge's walk down to the sidewalk: from (x, z) at height `top`, `RAMP_RUN` metres the way (ux, uz) points, to height `foot`. */
interface Ramp { x: number; z: number; ux: number; uz: number; top: number; foot: number }

/** A bridge's centre line and deck, as the map draws it: a straight slope from one bank to the other. */
export interface Span {
  p: number[];
  foot: boolean;
  /** the deck's width, without railings */
  width: number;
  /** the ground height at each end */
  h0: number;
  h1: number;
  total: number;
  /** how far the deck's top sits above that slope */
  lift: number;
  style: BridgeStyle;
  /**
   * For an overpass, the deck's height along it (before `lift`) as `[s, y, ...]`, in place of the
   * straight slope from end to end (see `overpasses.ts`).
   */
  profile?: number[];
  /** the streets an overpass crosses */
  crossings?: Crossing[];
  /** steps from an overpass's open ends down to the ground */
  flights?: Flight[];
  /** how much wider than its street a street bridge is on the left and right, for its walks */
  walks?: { left: number; right: number };
  /** a walk on a street bridge's own deck: people cross on it, but the street's bridge draws it */
  carried?: true;
  /** the slopes from a walk's ends down to the sidewalks leading onto it, for the people on them */
  ramps?: Ramp[];
  /** a footbridge out of a building's upper floor: how high above the ground each end is. The building's model holds it up. */
  rise?: [number, number];
  /** a street bridge with concrete balustrades and lantern pillars (Kamiaken Street) */
  balustrade?: true;
}

/**
 * The map's bridges (OpenStreetMap ways tagged `bridge=yes`) as spans. Footbridges over a street
 * become overpasses, high enough for the traffic under them (see `overpasses.ts`).
 */
export function bridgeSpans(map: MapData, heightAt: (x: number, z: number) => number): Span[] {
  const bridges = map.roads.filter((r) => r.b === 1 && r.p.length >= 4);
  const spans = new Map(bridges.map((road) => [road, spanOf(road, heightAt)]));
  for (const road of bridges) {
    const span = spans.get(road)!;
    const { left, right, paths } = walksOn(road, bridges);
    if (left || right) span.walks = { left, right };
    if (hasBalustrade(road)) span.balustrade = true;
    for (const path of paths) carry(spans.get(path)!, span, heightAt);
  }
  for (const span of spans.values()) if (span.foot && !span.carried) makeOverpass(span, map, heightAt);
  return [...spans.values()];
}

/** Puts a footpath on a street's bridge: at the height of the walk there. */
function carry(walk: Span, street: Span, heightAt: (x: number, z: number) => number): void {
  walk.carried = true;
  walk.profile = walkProfile(walk.p, street.p, street.h0, street.h1, street.total, street.lift + SURFACE + WALK_KERB - walk.lift);
  walk.ramps = ([0, 1] as const).map((end) => rampDown(walk, end, slopeAt(walk, end ? walk.total : 0) + walk.lift, 0, heightAt));
}

/** The slope down from one end of a bridge's walk, `across` metres to the right of the span's own line. */
function rampDown({ p }: Span, end: 0 | 1, top: number, across: number, heightAt: (x: number, z: number) => number): Ramp {
  const i = end ? p.length - 2 : 0, j = end ? p.length - 4 : 2;
  const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], length = Math.hypot(dx, dz) || 1;
  const ux = dx / length, uz = dz / length, right = end ? across : -across;
  const x = p[i] - uz * right, z = p[i + 1] + ux * right;
  return { x, z, ux, uz, top, foot: Math.min(top, heightAt(x + ux * RAMP_RUN, z + uz * RAMP_RUN) + SIDEWALK_TOP) };
}

function spanOf(road: MapRoad, heightAt: (x: number, z: number) => number): Span {
  const foot = road.k === 'path';
  const ring = foot && isRing(road.p);
  const shape = ring ? ringAsSpan(road.p, PLAZA_WALK) : { p: road.p, width: foot ? Math.max(road.w, FOOT_MIN_WIDTH) : road.w };
  const p = shape.p, rise = road.rise;
  let total = 0;
  for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return {
    p,
    foot,
    width: shape.width,
    h0: heightAt(p[0], p[1]) + (rise?.[0] ?? 0),
    h1: heightAt(p[p.length - 2], p[p.length - 1]) + (rise?.[1] ?? 0),
    total,
    // Just under the road's strip, so the strip stays the road's surface.
    lift: foot ? FOOT_DECK_LIFT : ROAD_LIFT[road.k as keyof typeof ROAD_LIFT] - SURFACE,
    style: foot ? (ring ? 'plaza' : rise ? 'overpass' : 'plank') : 'road',
    ...(rise && { rise }),
  };
}

/** Raises a footbridge that crosses a street to clear the traffic, with steps where an open end is left high. */
function makeOverpass(span: Span, map: MapData, heightAt: (x: number, z: number) => number): void {
  const crossings = crossingsOf(span.p, map.roads, heightAt);
  if (!crossings.length) return;
  const p = span.p, n = p.length;
  const buildings = map.buildings ?? [];
  const enters: [boolean, boolean] = [entersBuilding(p[0], p[1], buildings), entersBuilding(p[n - 2], p[n - 1], buildings)];
  const style = span.style === 'plank' ? 'overpass' : span.style;
  const profile = overpassProfile(span.total, span.h0, span.h1, crossings, span.lift, DECK_DEPTH[style], enters);
  // A footbridge already high over its street (beside a highway bridge, say) stays as it is.
  let raised = 0;
  for (let i = 0; i < profile.length; i += 2) raised = Math.max(raised, profile[i + 1] - slopeAt(span, profile[i]));
  if (raised < 0.05) return;
  span.style = style;
  span.crossings = crossings;
  span.profile = profile;
  span.flights = [];
  for (const end of [0, 1] as const) {
    if (enters[end]) continue;
    const i = end ? n - 2 : 0, j = end ? n - 4 : 2;
    const ox = p[i] - p[j], oz = p[i + 1] - p[j + 1];
    const length = Math.hypot(ox, oz) || 1;
    const top = slopeAt(span, end ? span.total : 0) + span.lift;
    const flight = flightDown(p[i], p[i + 1], ox / length, oz / length, top, heightAt, span.lift);
    if (flight) span.flights.push(flight);
  }
}

/** The height of the slope a span's deck follows, `travelled` metres from its start. */
function slopeAt(span: Span, travelled: number): number {
  if (span.profile) return profileAt(span.profile, travelled);
  return span.h0 + (span.h1 - span.h0) * (span.total ? travelled / span.total : 0);
}

/**
 * Where every part of a bridge goes: deck and railings along each stretch, a block under each end
 * reaching into the bank, and piers under long bridges reaching down to the ground.
 */
export function bridgeLayout(span: Span, heightAt: (x: number, z: number) => number): Placement[] {
  const out: Placement[] = [];
  if (span.carried) return out;
  const { p, width, style } = span;
  const deck = DECK_PIECE[style];
  const rail = span.balustrade ? 'balustrade' : RAIL_PIECE[style];
  const walks = span.walks ?? { left: 0, right: 0 };
  // A deck with a wider walk on one side reaches out further there.
  const middle = (walks.right - walks.left) / 2;
  // Railings stand just outside the deck's surface; the deck reaches out under them.
  const railOut = width / 2 + RAIL_OUT[style];
  const deckWidth = width + walks.left + walks.right + DECK_EXTRA[style];
  let travelled = 0;
  for (let i = 2; i < p.length; i += 2) {
    const x0 = p[i - 2], z0 = p[i - 1];
    const dx = p[i] - x0, dz = p[i + 1] - z0;
    const length = Math.hypot(dx, dz);
    if (length < 0.01) continue;
    const ux = dx / length, uz = dz / length;
    const heading = Math.atan2(ux, uz);
    // Right of the way along: (-uz, ux).
    const rx = -uz, rz = ux;
    const parts = Math.max(1, Math.round(length / PIECE_LENGTH));
    const each = length / parts;
    const bendIn = bendAt(p, i - 2), bendOut = bendAt(p, i);
    for (let k = 0; k < parts; k++) {
      const along = travelled + each * k;
      const x = x0 + ux * each * k, z = z0 + uz * each * k;
      const y = slopeAt(span, along) + span.lift;
      // Each part tilts with the deck under it (an overpass's deck climbs and levels off along it).
      const pitch = -Math.atan((slopeAt(span, along + each) - slopeAt(span, along)) / each);
      const stretch = each / PIECE_LENGTH;
      out.push({ piece: deck, x: x + rx * middle, y, z: z + rz * middle, heading, pitch, sx: deckWidth, sy: 1, sz: stretch });
      for (const side of [-1, 1]) {
        const walk = side < 0 ? walks.left : walks.right;
        // Round the outside of a bend, what stands `across` out runs on to meet the next stretch.
        const runOn = (across: number, bend: number) => (Math.sign(bend) === -side ? across * Math.tan(Math.abs(bend) / 2) : 0);
        const at = (across: number, y: number, edge = across) => {
          const before = k === 0 ? runOn(edge, bendIn) : 0, after = k === parts - 1 ? runOn(edge, bendOut) : 0;
          return {
            x: x + rx * across * side - ux * before, y: y + Math.tan(pitch) * before, z: z + rz * across * side - uz * before,
            heading, pitch, sy: 1, sz: stretch + (before + after) / PIECE_LENGTH,
          };
        };
        // The railing stands on the deck's edge: up on the walk, where there is one.
        const walkTop = y + SURFACE + WALK_KERB;
        out.push({ piece: rail, ...at(railOut + walk, walk ? walkTop : y), sx: 1 });
        if (!walk) continue;
        out.push({ piece: 'side_walk', ...at(width / 2 + (walk + 0.3) / 2, walkTop, width / 2 + walk + 0.3), sx: walk + 0.3 });
        out.push({ piece: 'kerb', ...at(width / 2, walkTop), sx: 1 });
      }
    }
    travelled += length;
  }
  // A block under each end, facing out of the bridge, reaching a little below the lowest land near it.
  for (const end of [0, 1]) {
    if (span.rise?.[end]) continue;
    const i = end ? p.length - 2 : 0;
    const j = end ? p.length - 4 : 2;
    const x = p[i], z = p[i + 1];
    const ox = x - p[j], oz = z - p[j + 1];
    const length = Math.hypot(ox, oz) || 1;
    const top = (end ? span.h1 : span.h0) + span.lift;
    let low = top;
    for (let d = 0; d <= 5; d += 1) low = Math.min(low, heightAt(x - (ox / length) * d, z - (oz / length) * d));
    out.push({
      piece: 'abutment', x: x + (oz / length) * middle * (end ? -1 : 1), y: top, z: z - (ox / length) * middle * (end ? -1 : 1), heading: Math.atan2(-ox, -oz), pitch: 0,
      sx: span.walks ? deckWidth - 0.1 : deckWidth + 0.6, sy: Math.max(2.5, top - low + 1), sz: 1,
    });
  }
  for (const end of [0, 1] as const) {
    for (const side of [-1, 1]) {
      const walk = side < 0 ? walks.left : walks.right;
      if (!walk) continue;
      // As wide as the walk and the railing's foot, so it covers the end block.
      const wide = walk + 0.55;
      const { x, z, ux, uz, top, foot } = rampDown(span, end, (end ? span.h1 : span.h0) + span.lift + SURFACE + WALK_KERB, side * (width / 2 + wide / 2), heightAt);
      if (top - foot > STEEPEST_RAMP) continue;
      out.push({
        piece: 'side_walk', x, y: top, z, heading: Math.atan2(ux, uz), pitch: Math.atan2(top - foot, RAMP_RUN),
        sx: wide, sy: 1, sz: Math.hypot(RAMP_RUN, top - foot) / PIECE_LENGTH,
      });
    }
  }
  // Piers, evenly along long bridges, wherever the deck is well above the ground; an overpass's
  // stand just off each street's kerbs instead, never in the traffic.
  const pierAt = (s: number) => {
    const at = pointAlong(p, s);
    const top = slopeAt(span, s) + span.lift - DECK_DEPTH[style];
    const ground = heightAt(at.x, at.z);
    if (top - ground < 0.5) return;
    const wide = width + walks.left + walks.right;
    out.push({
      piece: 'pier', x: at.x - Math.cos(at.heading) * middle, y: top, z: at.z + Math.sin(at.heading) * middle, heading: at.heading, pitch: 0, sx: wide * 0.75, sy: top - ground + 1, sz: 1,
    });
  };
  const crossings = span.crossings ?? [];
  const clearOfStreets = (s: number) => crossings.every((c) => Math.abs(s - c.s) > c.half);
  const piers = span.rise ? 0 : Math.floor(span.total / PIER_EVERY);
  for (let k = 1; k <= piers; k++) {
    const s = (span.total * k) / (piers + 1);
    if (clearOfStreets(s)) pierAt(s);
  }
  for (const c of crossings) {
    for (const s of [c.s - c.half, c.s + c.half]) if (s > 1 && s < span.total - 1 && clearOfStreets(s - Math.sign(s - c.s) * 0.01)) pierAt(s);
  }
  if (span.balustrade) out.push(...pillarsOf(span), ...wingOf(span));
  for (const flight of span.flights ?? []) out.push(...flightLayout(flight, deckWidth, railOut, heightAt));
  return out;
}

/** How sharply a line turns at its point `i` (radians, positive to the right), or 0 at its ends. */
function bendAt(p: readonly number[], i: number): number {
  if (i < 2 || i + 3 >= p.length) return 0;
  const ax = p[i] - p[i - 2], az = p[i + 1] - p[i - 1], bx = p[i + 2] - p[i], bz = p[i + 3] - p[i + 1];
  return Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
}

/** The lantern pillars at the four corners of a bridge with balustrades, each closing off the end of one. */
export function pillarsOf(span: Span): Placement[] {
  const { p, width, walks = { left: 0, right: 0 } } = span;
  const out: Placement[] = [];
  for (const end of [0, 1]) {
    const i = end ? p.length - 2 : 0, j = end ? p.length - 4 : 0;
    const dx = p[j + 2] - p[j], dz = p[j + 3] - p[j + 1], length = Math.hypot(dx, dz) || 1;
    const back = end ? -PILLAR_IN : PILLAR_IN;
    for (const side of [-1, 1]) {
      const across = (width / 2 + (side < 0 ? walks.left : walks.right) + RAIL_OUT.road) * side;
      out.push({
        piece: 'pillar', x: p[i] + (dx / length) * back - (dz / length) * across, y: (end ? span.h1 : span.h0) + span.lift + SURFACE + WALK_KERB, z: p[i + 1] + (dz / length) * back + (dx / length) * across,
        heading: Math.atan2(dx, dz), pitch: 0, sx: 1, sy: 1, sz: 1,
      });
    }
  }
  return out;
}

/** The short length of balustrade from the nearest pillar to Porchlight Pizza's corner, on a wall down the river bank. */
function wingOf(span: Span): Placement[] {
  const away = (p: Placement) => Math.hypot(p.x - WING_TO.x, p.z - WING_TO.z);
  const from = pillarsOf(span).sort((a, b) => away(a) - away(b))[0];
  const length = away(from);
  if (length > 8) return [];
  const at = { x: from.x, y: from.y, z: from.z, heading: Math.atan2(WING_TO.x - from.x, WING_TO.z - from.z), pitch: 0, sz: length / PIECE_LENGTH };
  return [{ piece: 'balustrade', ...at, sx: 1, sy: 1 }, { piece: 'kerb', ...at, sx: 1.8, sy: 9 }];
}

/** A flight of solid steps down from an overpass's end, railings either side tilted with it. */
function flightLayout(flight: Flight, deckWidth: number, railOut: number, heightAt: (x: number, z: number) => number): Placement[] {
  const out: Placement[] = [];
  const heading = Math.atan2(flight.ux, flight.uz);
  const rx = -flight.uz, rz = flight.ux;
  for (let k = 1; k <= flight.steps; k++) {
    const x = flight.x + flight.ux * flight.tread * (k - 1), z = flight.z + flight.uz * flight.tread * (k - 1);
    const y = flight.top - flight.riser * k;
    const ground = Math.min(heightAt(x, z), heightAt(x + flight.ux * flight.tread, z + flight.uz * flight.tread));
    out.push({ piece: 'step', x, y, z, heading, pitch: 0, sx: deckWidth, sy: Math.max(0.3, y - ground + 0.3), sz: flight.tread });
  }
  const run = flight.tread * flight.steps;
  const drop = flight.riser * flight.steps;
  const pitch = Math.atan2(drop, run);
  for (const side of [-1, 1]) {
    out.push({
      piece: 'walk_rail', x: flight.x + rx * railOut * side, y: flight.top, z: flight.z + rz * railOut * side,
      heading, pitch, sx: 1, sy: 1, sz: Math.hypot(run, drop) / PIECE_LENGTH,
    });
  }
  return out;
}

function pointAlong(p: number[], distance: number): { x: number; z: number; heading: number } {
  let left = distance;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1];
    const length = Math.hypot(dx, dz);
    if (left <= length || i === p.length - 2) {
      const t = length ? Math.min(1, left / length) : 0;
      return { x: p[i - 2] + dx * t, z: p[i - 1] + dz * t, heading: Math.atan2(dx, dz) };
    }
    left -= length;
  }
  return { x: p[0], z: p[1], heading: 0 };
}

/** Every bridge on the map, built from the parts, as one mesh lit flat in the parts' own colours. */
export function buildBridges(spans: Span[], pieces: BridgePieces, heightAt: (x: number, z: number) => number): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  for (const span of spans) {
    for (const place of bridgeLayout(span, heightAt)) {
      e.set(place.pitch, place.heading, 0);
      m.compose(at.set(place.x, place.y, place.z), q.setFromEuler(e), size.set(place.sx, place.sy, place.sz));
      parts.push(pieces[place.piece].clone().applyMatrix4(m));
    }
  }
  const geometry = parts.length ? mergeGeometries(parts)! : new THREE.BufferGeometry();
  parts.forEach((g) => g.dispose());
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  paintedFinish(material);
  snowOnTop(material);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'bridges';
  return mesh;
}

/** Snow lies on whatever faces up: the walks, the copings and the pillars' caps. (`paintedFinish` passes on where each spot is.) */
function snowOnTop(material: THREE.Material): void {
  patchShader(material, 'bridge-snow', (shader) => {
    shader.uniforms.uBridgeSnow = SNOW_UNIFORM;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBridgeSnow;')
      .replace('#include <lights_lambert_fragment>', `if (uBridgeSnow > 0.0) {
  float faceUp = abs(normalize(cross(dFdx(vStoryWorld), dFdy(vStoryWorld))).y);
  float drift = 0.55 + 0.35 * storyNoise(vStoryWorld.xz * 0.7);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99), uBridgeSnow * drift * smoothstep(0.55, 0.85, faceUp));
}
#include <lights_lambert_fragment>`);
  });
}

/** The glass of the lanterns on the bridges' pillars, which glows at night, and where each one is. */
export function buildBridgeLanterns(spans: Span[], glass: THREE.BufferGeometry, height: number): { mesh: THREE.InstancedMesh; glows: THREE.Vector3[] } {
  const places = spans.filter((s) => s.balustrade).flatMap(pillarsOf);
  const material = new THREE.MeshLambertMaterial({ color: '#f6ecd0', flatShading: true });
  glowsAtNight(material);
  const mesh = new THREE.InstancedMesh(glass, material, places.length);
  places.forEach(({ x, y, z, heading }, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(heading).setPosition(x, y, z)));
  mesh.name = 'bridge-lanterns';
  return { mesh, glows: places.map(({ x, y, z }) => new THREE.Vector3(x, y + height, z)) };
}

/** A bridge stretch, for `BridgeDecks`. */
interface DeckPiece {
  ax: number; az: number; bx: number; bz: number;
  /** the deck surface's height at each end, as walkers and cars stand on it */
  ya: number; yb: number;
  half: number;
  /** anyone here is on the deck, whatever height they were at: they set out from a building's upper floor, and no path runs under it */
  always?: boolean;
}

const DECK_CELL = 64;

/**
 * The bridges' decks, for the walkers and cars out and about, so they cross on the deck
 * rather than dipping into the creek bed under it. Like the drive mode's `RoadIndex`,
 * a deck only counts if it's near the height they were at, so a path under a bridge stays under it.
 */
export class BridgeDecks {
  private readonly cells = new Map<string, DeckPiece[]>();

  /**
   * @param spans only the bridges these walkers or cars use (footbridges for people, road bridges for cars)
   * @param standLift how far above the ground they're usually drawn (their own lift), so they stand on the deck's top
   * @param margin how far beyond the deck's edges still counts as on it (metres)
   */
  constructor(spans: Span[], standLift: number, margin = 0.5) {
    for (const span of spans) {
      // Cars keep to the road's strip as on the ground; walkers step up onto the planks.
      const surface = span.foot ? span.lift - standLift : 0;
      const half = span.width / 2 + margin;
      let travelled = 0;
      for (let i = 2; i < span.p.length; i += 2) {
        const ax = span.p[i - 2], az = span.p[i - 1], bx = span.p[i], bz = span.p[i + 1];
        const length = Math.hypot(bx - ax, bz - az);
        // An overpass's deck bends as it climbs and levels off: follow it a few metres at a time.
        const parts = span.profile ? Math.max(1, Math.ceil(length / 3)) : 1;
        for (let k = 0; k < parts; k++) {
          const t0 = k / parts, t1 = (k + 1) / parts;
          this.add({
            ax: ax + (bx - ax) * t0, az: az + (bz - az) * t0, bx: ax + (bx - ax) * t1, bz: az + (bz - az) * t1,
            ya: slopeAt(span, travelled + length * t0) + surface, yb: slopeAt(span, travelled + length * t1) + surface,
            half, always: !!span.rise,
          });
        }
        travelled += length;
      }
      for (const r of span.ramps ?? []) {
        this.add({ ax: r.x, az: r.z, bx: r.x + r.ux * RAMP_RUN, bz: r.z + r.uz * RAMP_RUN, ya: r.top - standLift, yb: r.foot - standLift, half });
      }
      // Up and down an overpass's steps.
      for (const f of span.flights ?? []) {
        const run = f.tread * f.steps;
        this.add({ ax: f.x, az: f.z, bx: f.x + f.ux * run, bz: f.z + f.uz * run, ya: f.top - span.lift + surface, yb: f.top - span.lift + surface - f.riser * f.steps, half });
      }
    }
  }

  private add(piece: DeckPiece): void {
    const x0 = Math.floor((Math.min(piece.ax, piece.bx) - piece.half) / DECK_CELL), x1 = Math.floor((Math.max(piece.ax, piece.bx) + piece.half) / DECK_CELL);
    const z0 = Math.floor((Math.min(piece.az, piece.bz) - piece.half) / DECK_CELL), z1 = Math.floor((Math.max(piece.az, piece.bz) + piece.half) / DECK_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = `${cx},${cz}`;
        const list = this.cells.get(key);
        if (list) list.push(piece);
        else this.cells.set(key, [piece]);
      }
    }
  }

  /**
   * The deck's height here, if a bridge is here (within `reach` metres of `nearHeight`, when given);
   * otherwise null.
   */
  at(x: number, z: number, nearHeight?: number, reach = 1.5): number | null {
    let best: number | null = null;
    this.each(x, z, 0, (y, _beyond, always) => {
      if (!always && nearHeight !== undefined && Math.abs(y - nearHeight) > reach) return;
      if (best === null || y > best) best = y;
    });
    return best;
  }

  /**
   * The highest deck within `extra` metres beyond a deck's edge (its margin included): its height
   * there, and how far beyond the edge this spot is (0 when on it). Null if none is that close.
   */
  near(x: number, z: number, extra: number): { y: number; beyond: number } | null {
    let best: { y: number; beyond: number } | null = null;
    this.each(x, z, extra, (y, beyond) => {
      if (best === null || y > best.y) best = { y, beyond };
    });
    return best;
  }

  /** Calls `visit` with the deck height and the distance beyond its edge, for each deck within `extra` of here. */
  private each(x: number, z: number, extra: number, visit: (y: number, beyond: number, always?: boolean) => void): void {
    const seen = new Set<DeckPiece>();
    const reach = Math.ceil(extra / DECK_CELL);
    const cx = Math.floor(x / DECK_CELL), cz = Math.floor(z / DECK_CELL);
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        for (const d of this.cells.get(`${cx + i},${cz + j}`) ?? []) {
          if (seen.has(d)) continue;
          seen.add(d);
          const dx = d.bx - d.ax, dz = d.bz - d.az;
          const lengthSq = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - d.ax) * dx + (z - d.az) * dz) / lengthSq));
          const beyond = Math.max(0, Math.hypot(x - d.ax - dx * t, z - d.az - dz * t) - d.half);
          if (beyond > extra) continue;
          visit(d.ya + (d.yb - d.ya) * t, beyond, d.always);
        }
      }
    }
  }
}

/**
 * The land with the road bridges' decks on it, for what keeps to the roads: the live buses and
 * their route lines. Pullman has no road passing under another, so anything on a road bridge's
 * footprint is on its deck. Pullman Transit's route lines can run a few metres off the street's
 * middle, so a little beside the bridge counts too.
 */
export function withRoadBridges(terrain: Terrain, spans: Span[]): Terrain {
  const decks = new BridgeDecks(spans.filter((s) => !s.foot), 0, ROUTE_MARGIN);
  const ground = Object.create(terrain) as Terrain;
  ground.heightAt = (x: number, z: number) => {
    const land = terrain.heightAt(x, z);
    const deck = decks.near(x, z, ROUTE_FADE);
    if (!deck) return land;
    // Further off the deck than that, ease down to the land, never below it.
    return Math.max(land, deck.y + (land - deck.y) * (deck.beyond / ROUTE_FADE));
  };
  return ground;
}
