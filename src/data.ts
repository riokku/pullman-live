// Shapes of the data files built by the scripts in tools/.
import type { MeasuredPart } from './measuredParts';

/** Flat list of points: x0, z0, x1, z1, … in map meters. */
export type FlatPoints = number[];

export interface MapRoad {
  /** major | minor | service | path */
  k: 'major' | 'minor' | 'service' | 'path';
  w: number;
  p: FlatPoints;
  n?: string;
  b?: 1;
  /** for a bridge that ends in a building's upper floor: how high its deck is above the ground at its start and end (metres) */
  rise?: [number, number];
  /**
   * Which sides of a street have a sidewalk, as OpenStreetMap tags it, left then right looking
   * along the way: y (beside the curb), s (its own path, with grass between), n (none), ? (not tagged).
   */
  sw?: string;
  /** 1 for a path that's a sidewalk */
  f?: 1;
  /** for a path that isn't a sidewalk, what it's made of: a (asphalt), c (concrete), g (gravel) or d (dirt) */
  /** 1 for an aisle through a parking lot */
  a?: 1;
  s?: 'a' | 'c' | 'g' | 'd';
  /** one way: 1 along the line, -1 against it */
  o?: 1 | -1;
  /** how many lanes, when OpenStreetMap says */
  l?: number;
  /** for a path that's a flight of outdoor steps: 1, or 2 if it has handrails */
  st?: 1 | 2;
}

/** A crossing painted on the street: `z` bars (zebra or continental), `l` two lines. */
export interface MapCrossing {
  x: number;
  z: number;
  s: 'z' | 'l';
}

/** A wall, fence or hedge OpenStreetMap lists: chain-link fence, other fence, wall, retaining wall or hedge. */
export interface MapBarrier {
  k: 'chain' | 'fence' | 'wall' | 'retaining' | 'hedge';
  p: FlatPoints;
  /** height (m), when tagged */
  h?: number;
  /** for a chain-link fence round a ball field: the yellow safety cap along its top */
  cap?: true;
}

/**
 * A gate, bollard or other barrier on a road or path: where its middle is, the angle across the way
 * (`a`, radians: across is (cos a, sin a) in x, z) and the way's width (`w`, metres). `m` 'w' is a
 * wooden bollard; `l` is a gate mapped as a line across an opening (its width is the line's length).
 */
export interface MapRoadBarrier {
  k: 'gate' | 'lift' | 'bollard' | 'jersey' | 'chain' | 'block';
  x: number;
  z: number;
  a: number;
  w: number;
  m?: 'w';
  l?: 1;
}

/** An outdoor swimming pool: its outline, and `l` if it's for swimming laps (OpenStreetMap's sport=swimming). */
/** A post box: where, and whose ('f' FedEx, 'u' UPS; none for the Postal Service's blue boxes). */
export interface MapPostBox { x: number; z: number; o?: 'f' | 'u'; }

/** A fountain: where it stands, and its basin's outline (closed, flat x, z pairs) when that's mapped. */
export interface MapFountain { x: number; z: number; p?: FlatPoints; }
/** A picnic table: where it stands, and `m: 'm'` for a metal one (wooden otherwise). */
export interface MapPicnicTable { x: number; z: number; m?: 'm'; }

/** A fire pit: where it is, and its outline (closed, flat x, z pairs) when that's mapped. */
export interface MapFirePit { x: number; z: number; p?: FlatPoints; }

export interface MapPool {
  p: FlatPoints;
  l?: 1;
}

export interface MapBuilding {
  p: FlatPoints;
  h: number;
  k: string;
  n?: string;
  c?: string;
  r?: string;
  /** How it really looks, for the buildings that were measured. Never in the map data: `fixBuildings` adds it as the map loads. */
  look?: BuildingLook;
}

/** How a measured building looks (decision 0260). Heights are metres above its floor: the average height of the ground at its corners. */
export interface BuildingLook {
  /** Its flat roof's colour, or its house's shingles. */
  roof?: string;
  /** Its walls' colour. */
  wall?: string;
  /** The height of its flat roof, where it's built by the shop kit. */
  roofAt?: number;
  /** Where an apartment building's walls stop and its roof begins; the roof rises from there to the building's height. */
  eaves?: number;
  /** The part of its outline the shop kit builds, if not all of it (as x, z, x, z…). */
  core?: FlatPoints;
  /** A sloping skirt of roof all round its flat one: its colour, its foot and top, and how far in it reaches. */
  skirt?: { colour: string; foot: number; top: number; deep: number };
  /** The parts drawn plainly to their measured shape: all of it if no `core` or `roofAt` is given. */
  parts?: readonly MeasuredPart[];
}

/** What kind of sports field a pitch is (see tools/sportsFields.mjs). */
export type SportKind = 'soccer' | 'football' | 'baseball' | 'tennis' | 'pickleball' | 'basketball' | 'volleyball' | 'track' | 'sand' | 'tartan' | 'court' | 'grass';

export interface MapArea {
  k: 'water' | 'pitch' | 'park' | 'grass' | 'wood' | 'farm' | 'parking';
  p: FlatPoints;
  /** for a farm that isn't a crop field: y (farmyard) or o (orchard) */
  f?: 'y' | 'o';
  /** for a pitch, what kind of sports field it is */
  s?: SportKind;
  /** 1 for a parking lot traced by hand, with its own curbs (`siteFixes.ts`) */
  t?: 1;
  /** for a parking lot that isn't asphalt, what it's made of: g (gravel) or c (concrete) */
  m?: 'g' | 'c';
  /** a walk or yard traced by hand (`siteFixes.ts`), where no parking spaces are painted */
  yard?: true;
}

export interface MapPlace {
  n: string;
  k: string;
  x: number;
  z: number;
  h?: string;
  a?: string;
  w?: string;
  t?: string;
  /** a sentence or two about it, for its card */
  about?: string;
}

/** A river or creek, along its flow (OpenStreetMap draws them downstream). */
export interface MapWaterway {
  /** width of the channel, bank to bank (m): 9 for the river, 3 for creeks */
  w: number;
  p: FlatPoints;
  /** 1 for a small creek that runs only in wet months (dry most of the year) */
  d?: 1;
}

export interface MapData {
  attribution: string;
  roads: MapRoad[];
  buildings: MapBuilding[];
  areas: MapArea[];
  waterways: MapWaterway[];
  /** railway track in the ground; `d: 1` for a disused line */
  rails: { p: FlatPoints; d?: 1 }[];
  places: MapPlace[];
  barriers?: MapBarrier[];
  /** gates, bollards and other barriers on roads and paths */
  roadBarriers?: MapRoadBarrier[];
  /** painted crossings */
  crossings?: MapCrossing[];
  /** stop signs, as x, z pairs */
  stops?: FlatPoints;
  /** traffic signals (at a junction, or a signalled crossing), as x, z pairs */
  signals?: FlatPoints;
  /** the outline of each playground (each is also among the parks in `areas`) */
  playgrounds?: FlatPoints[];
  /** The outdoor swimming pools (OpenStreetMap's leisure=swimming_pool). */
  pools?: MapPool[];
  /** fire hydrants, as flat x, z pairs */
  hydrants?: FlatPoints;
  postBoxes?: MapPostBox[];
  /** turning circles at the ends of dead-end streets (OpenStreetMap's highway=turning_circle), as x, z pairs */
  turns?: FlatPoints;
  /** mini roundabouts (highway=mini_roundabout), as x, z pairs */
  minis?: FlatPoints;
  /** where bikes are parked (amenity=bicycle_parking): each spot, and how many bikes it takes if mapped */
  bikeParking?: { x: number; z: number; c?: number }[];
  /** The fountains (OpenStreetMap's amenity=fountain): where each stands, and its basin's outline when that's mapped. */
  fountains?: MapFountain[];
  /** The picnic tables (OpenStreetMap's picnic tables, and a table in the middle of each picnic site mapped as an area). */
  picnicTables?: MapPicnicTable[];
  /** The fire pits: where each is, and its outline when that's mapped. */
  firePits?: MapFirePit[];
  /** statues and sculptures (tourism=artwork): `k` is `c` for Cougar Pride, `v` for The Caring Call, `s` for another statue of a person, none for a sculpture */
  artworks?: MapArtwork[];
  /** The dog parks (leisure=dog_park): the outline of each fenced run. */
  dogParks?: FlatPoints[];
  /** The benches mapped as points (amenity=bench); `n` is 1 where the bench has no back. */
  benches?: { x: number; z: number; n?: 1 }[];
}

export interface MapArtwork {
  x: number;
  z: number;
  k?: 'c' | 'v' | 's';
}

export interface TerrainInfo {
  source: string;
  spacing: number;
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseHeight: number;
  minHeight: number;
  maxHeight: number;
}

export interface TransitRoute {
  id: string;
  name: string;
  short: string;
  color: string;
  textColor: string;
}

export interface TransitData {
  publisher: string;
  version: string;
  fetched: string;
  routes: TransitRoute[];
  shapes: Record<string, { p: FlatPoints; d: number[] }>;
  stops: { id: string; name: string; x: number; z: number }[];
  /** times: [stop index, seconds after midnight, distance along shape (-1 if unknown), GTFS stop_sequence] */
  trips: { id: string; route: string; service: string; shape: string; headsign: string; block: string; times: [number, number, number, number][] }[];
  services: { id: string; days: boolean[]; start: string; end: string }[];
  exceptions: { service: string; date: string; added: boolean }[];
}

export async function loadJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return (await res.json()) as T;
}
