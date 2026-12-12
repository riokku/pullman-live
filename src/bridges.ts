import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapData, MapRoad } from './data';
import type { Terrain } from './terrain';
import { paintedFinish } from './storybook';

/** The bridge parts modelled in Blender (`assets/bridges/bridges.blend`). */
export const BRIDGE_MODELS_URL = 'models/bridges/bridges.glb';

/** The parts each bridge is built from, repeated and stretched along it (see `tools/blender/bridges.py`). */
export const BRIDGE_PIECES = ['road_rail', 'foot_rail', 'road_deck', 'foot_deck', 'abutment', 'pier'] as const;
export type BridgePiece = (typeof BRIDGE_PIECES)[number];
export type BridgePieces = Record<BridgePiece, THREE.BufferGeometry>;

/** How long each railing and deck part is as modelled (metres). */
export const PIECE_LENGTH = 3;

/** How far above the land a footbridge's deck sits at its ends (paths are painted on the ground). */
const FOOT_DECK_LIFT = 0.12;
/** Footbridges are drawn at least this wide (metres), however narrow the path. */
const FOOT_MIN_WIDTH = 2;
/** How high above the land a road's strip floats, by kind (as `roads.ts` draws it). */
const ROAD_LIFT = { service: 0.25, minor: 0.29, major: 0.33 };
/** A pier goes under long bridges about this often (metres). */
const PIER_EVERY = 14;
/** How far beside a road bridge buses and route lines still count as on it (metres). */
const ROUTE_MARGIN = 5;
/**
 * Some of Pullman Transit's route lines cut a corner across a creek beside a bridge. Within this far
 * beyond that margin they ease down from the deck to the land, rather than dropping into the creek bed (metres).
 */
const ROUTE_FADE = 12;
/** How deep each part reaches below the deck's top. */
const DECK_DEPTH = { road: 0.95, foot: 0.5 };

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
}

/** The map's bridges (OpenStreetMap ways tagged `bridge=yes`) as spans. */
export function bridgeSpans(map: MapData, heightAt: (x: number, z: number) => number): Span[] {
  return map.roads.filter((r) => r.b === 1 && r.p.length >= 4).map((road) => spanOf(road, heightAt));
}

function spanOf(road: MapRoad, heightAt: (x: number, z: number) => number): Span {
  const p = road.p;
  let total = 0;
  for (let i = 2; i < p.length; i += 2) total += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  const foot = road.k === 'path';
  return {
    p,
    foot,
    width: foot ? Math.max(road.w, FOOT_MIN_WIDTH) : road.w,
    h0: heightAt(p[0], p[1]),
    h1: heightAt(p[p.length - 2], p[p.length - 1]),
    total,
    // Just under the road's strip, so the strip stays the road's surface.
    lift: foot ? FOOT_DECK_LIFT : ROAD_LIFT[road.k as keyof typeof ROAD_LIFT] - 0.02,
  };
}

/** The height of the slope a span's deck follows, `travelled` metres from its start. */
function slopeAt(span: Span, travelled: number): number {
  return span.h0 + (span.h1 - span.h0) * (span.total ? travelled / span.total : 0);
}

/**
 * Where every part of a bridge goes: deck and railings along each stretch, a block under each end
 * reaching into the bank, and piers under long bridges reaching down to the ground.
 */
export function bridgeLayout(span: Span, heightAt: (x: number, z: number) => number): Placement[] {
  const out: Placement[] = [];
  const { p, foot, width } = span;
  const deck: BridgePiece = foot ? 'foot_deck' : 'road_deck';
  const rail: BridgePiece = foot ? 'foot_rail' : 'road_rail';
  // Railings stand just outside the deck's surface; the deck reaches out under them.
  const railOut = width / 2 + (foot ? 0.03 : 0.15);
  const deckWidth = width + (foot ? 0.1 : 0.6);
  const slope = span.total ? (span.h1 - span.h0) / span.total : 0;
  const pitch = -Math.atan(slope);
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
    for (let k = 0; k < parts; k++) {
      const along = travelled + each * k;
      const x = x0 + ux * each * k, z = z0 + uz * each * k;
      const y = slopeAt(span, along) + span.lift;
      const stretch = each / PIECE_LENGTH;
      out.push({ piece: deck, x, y, z, heading, pitch, sx: deckWidth, sy: 1, sz: stretch });
      for (const side of [-1, 1]) {
        out.push({ piece: rail, x: x + rx * railOut * side, y, z: z + rz * railOut * side, heading, pitch, sx: 1, sy: 1, sz: stretch });
      }
    }
    travelled += length;
  }
  // A block under each end, facing out of the bridge, reaching a little below the lowest land near it.
  for (const end of [0, 1]) {
    const i = end ? p.length - 2 : 0;
    const j = end ? p.length - 4 : 2;
    const x = p[i], z = p[i + 1];
    const ox = x - p[j], oz = z - p[j + 1];
    const length = Math.hypot(ox, oz) || 1;
    const top = (end ? span.h1 : span.h0) + span.lift;
    let low = top;
    for (let d = 0; d <= 5; d += 1) low = Math.min(low, heightAt(x - (ox / length) * d, z - (oz / length) * d));
    out.push({
      piece: 'abutment', x, y: top, z, heading: Math.atan2(-ox, -oz), pitch: 0,
      sx: deckWidth + 0.6, sy: Math.max(2.5, top - low + 1), sz: 1,
    });
  }
  // Piers, evenly along long bridges, wherever the deck is well above the ground.
  const piers = Math.floor(span.total / PIER_EVERY);
  for (let k = 1; k <= piers; k++) {
    const at = pointAlong(p, (span.total * k) / (piers + 1));
    const top = slopeAt(span, (span.total * k) / (piers + 1)) + span.lift - DECK_DEPTH[foot ? 'foot' : 'road'];
    const ground = heightAt(at.x, at.z);
    if (top - ground < 0.5) continue;
    out.push({ piece: 'pier', x: at.x, y: top, z: at.z, heading: at.heading, pitch: 0, sx: width * 0.75, sy: top - ground + 1, sz: 1 });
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
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'bridges';
  return mesh;
}

/** Downloads the bridge parts (with the model loader, after the map shows). */
export async function loadBridgePieces(): Promise<BridgePieces> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BRIDGE_MODELS_URL);
  return bridgePieces(gltf.scene);
}

/** The file's parts, each in its own space (its size kept, where it sits in the file left out), coloured as modelled. */
export function bridgePieces(root: THREE.Object3D): BridgePieces {
  root.updateMatrixWorld(true);
  const pieces = {} as BridgePieces;
  for (const name of BRIDGE_PIECES) {
    const object = root.getObjectByName(name);
    if (!object) throw new Error(`The bridge parts file has no ${name}`);
    pieces[name] = coloured(object);
  }
  return pieces;
}

function coloured(object: THREE.Object3D): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  // Keep the part's own size (the packed file keeps it on the part's node) but not where it sits.
  const keep = new THREE.Matrix4().copy(object.parent ? object.parent.matrixWorld : new THREE.Matrix4()).invert();
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const material = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshStandardMaterial;
    const colour = material.color ?? new THREE.Color('#ffffff');
    const geometry = o.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    const count = geometry.index ? geometry.index.count : position.count;
    m.multiplyMatrices(keep, o.matrixWorld);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  });
  const piece = new THREE.BufferGeometry();
  piece.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  piece.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return piece;
}

/** A bridge stretch, for `BridgeDecks`. */
interface DeckPiece {
  ax: number; az: number; bx: number; bz: number;
  /** the deck surface's height at each end, as walkers and cars stand on it */
  ya: number; yb: number;
  half: number;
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
      let travelled = 0;
      for (let i = 2; i < span.p.length; i += 2) {
        const ax = span.p[i - 2], az = span.p[i - 1], bx = span.p[i], bz = span.p[i + 1];
        const length = Math.hypot(bx - ax, bz - az);
        const piece = {
          ax, az, bx, bz,
          ya: slopeAt(span, travelled) + surface, yb: slopeAt(span, travelled + length) + surface,
          half: span.width / 2 + margin,
        };
        travelled += length;
        const x0 = Math.floor((Math.min(ax, bx) - piece.half) / DECK_CELL), x1 = Math.floor((Math.max(ax, bx) + piece.half) / DECK_CELL);
        const z0 = Math.floor((Math.min(az, bz) - piece.half) / DECK_CELL), z1 = Math.floor((Math.max(az, bz) + piece.half) / DECK_CELL);
        for (let cx = x0; cx <= x1; cx++) {
          for (let cz = z0; cz <= z1; cz++) {
            const key = `${cx},${cz}`;
            const list = this.cells.get(key);
            if (list) list.push(piece);
            else this.cells.set(key, [piece]);
          }
        }
      }
    }
  }

  /**
   * The deck's height here, if a bridge is here (within `reach` metres of `nearHeight`, when given);
   * otherwise null.
   */
  at(x: number, z: number, nearHeight?: number, reach = 1.5): number | null {
    let best: number | null = null;
    this.each(x, z, 0, (y) => {
      if (nearHeight !== undefined && Math.abs(y - nearHeight) > reach) return;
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
  private each(x: number, z: number, extra: number, visit: (y: number, beyond: number) => void): void {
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
          visit(d.ya + (d.yb - d.ya) * t, beyond);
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
