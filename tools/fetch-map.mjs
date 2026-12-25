// Downloads OpenStreetMap data (roads, buildings, parks, water, shops) for the
// map area from the OpenStreetMap API and writes a compact public/data/map.json.
// OpenStreetMap data is (c) OpenStreetMap contributors, ODbL.
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { AREA, toLocal } from './area.mjs';
import { sidewalkSides } from './sidewalks.mjs';
import { lotSurface } from './parking.mjs';
import { pitchKind } from './sportsFields.mjs';
import { trailSurface } from './trails.mjs';

const CACHE_DIR = 'tools/.cache/osm';
const TILES_X = 6;
const TILES_Y = 5;

/**
 * Downloads the area from the OpenStreetMap API in small tiles (the API caps
 * each request at 50,000 nodes), caching each tile so re-runs are free.
 * Returns ways and relations with their node coordinates filled in, in the
 * same shape the Overpass API's `out geom` uses.
 */
async function loadOsm() {
  await mkdir(CACHE_DIR, { recursive: true });
  const nodes = new Map(), ways = new Map(), relations = new Map();
  for (let ty = 0; ty < TILES_Y; ty++) {
    for (let tx = 0; tx < TILES_X; tx++) {
      const w = AREA.west + ((AREA.east - AREA.west) * tx) / TILES_X;
      const e = AREA.west + ((AREA.east - AREA.west) * (tx + 1)) / TILES_X;
      const s = AREA.south + ((AREA.north - AREA.south) * ty) / TILES_Y;
      const n = AREA.south + ((AREA.north - AREA.south) * (ty + 1)) / TILES_Y;
      const file = `${CACHE_DIR}/${tx}-${ty}.json`;
      let json;
      if (existsSync(file)) {
        json = JSON.parse(await readFile(file, 'utf8'));
      } else {
        const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${w.toFixed(5)},${s.toFixed(5)},${e.toFixed(5)},${n.toFixed(5)}`;
        const res = await fetch(url, { headers: { 'user-agent': 'pullman-live-map-builder/0.1' } });
        if (!res.ok) throw new Error(`${url} -> ${res.status}: ${await res.text()}`);
        json = await res.json();
        await writeFile(file, JSON.stringify(json));
        console.log(`tile ${tx},${ty}: ${json.elements.length} elements`);
      }
      for (const el of json.elements) {
        if (el.type === 'node') nodes.set(el.id, el);
        else if (el.type === 'way') ways.set(el.id, el);
        else relations.set(el.id, el);
      }
    }
  }
  const geometryOf = (way) => {
    const g = way.nodes.map((id) => nodes.get(id)).filter(Boolean).map((nd) => ({ lat: nd.lat, lon: nd.lon }));
    return g.length === way.nodes.length ? g : null;
  };
  const elements = [];
  for (const nd of nodes.values()) if (nd.tags) elements.push(nd);
  for (const way of ways.values()) {
    const geometry = geometryOf(way);
    if (geometry) elements.push({ ...way, geometry });
  }
  for (const rel of relations.values()) {
    const members = rel.members.map((m) => {
      const way = m.type === 'way' ? ways.get(m.ref) : undefined;
      return { ...m, geometry: way ? geometryOf(way) : undefined };
    });
    elements.push({ ...rel, members });
  }
  return { elements };
}

const round = (v) => Math.round(v * 10) / 10;
function flatPoints(geometry) {
  const out = [];
  for (const g of geometry) {
    const p = toLocal(g.lat, g.lon);
    out.push(round(p.x), round(p.z));
  }
  return out;
}

/** Joins the outer member ways of a multipolygon into closed rings. */
function outerRings(relation) {
  const pieces = relation.members
    .filter((m) => m.type === 'way' && m.role === 'outer' && m.geometry)
    .map((m) => m.geometry.map((g) => [g.lat, g.lon]));
  const rings = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (pieces.length) {
    let ring = pieces.shift();
    let grew = true;
    while (!same(ring[0], ring[ring.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        const end = ring[ring.length - 1];
        if (same(p[0], end)) ring = ring.concat(p.slice(1));
        else if (same(p[p.length - 1], end)) ring = ring.concat(p.slice(0, -1).reverse());
        else continue;
        pieces.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (same(ring[0], ring[ring.length - 1])) rings.push(ring.map(([lat, lon]) => ({ lat, lon })));
  }
  return rings;
}

const ROAD_KINDS = {
  motorway: ['major', 14], trunk: ['major', 13], primary: ['major', 12], secondary: ['major', 11],
  tertiary: ['minor', 9], unclassified: ['minor', 7], residential: ['minor', 7], living_street: ['minor', 6],
  motorway_link: ['major', 8], trunk_link: ['major', 8], primary_link: ['major', 8], secondary_link: ['minor', 7],
  tertiary_link: ['minor', 7], service: ['service', 4.5],
  footway: ['path', 2], path: ['path', 2], pedestrian: ['path', 5], cycleway: ['path', 2.5], steps: ['path', 2], track: ['path', 3],
};

/**
 * Walls, fences and hedges OpenStreetMap lists. Pullman's mapped fences are round sports fields,
 * yards and utility sites; most say nothing about their type, so they're drawn as chain-link,
 * the commonest kind there (a fence that names another type is drawn as a plain fence).
 */
// Buildings OpenStreetMap still maps that have been pulled down since, by OSM way id (decision 0261).
// Drop one once OpenStreetMap does.
const DEMOLISHED = new Map([
  [917582774, 'a house beyond Bishop Boulevard: the aerial photo shows bare earth'],
]);

// Buildings standing today that OpenStreetMap doesn't map yet, outlined from WSU's campus map and
// aerial photos (decision 0127). Drop one once OpenStreetMap maps it.
const UNMAPPED_BUILDINGS = [
  { n: 'USDA-ARS Plant Bioscience Research Building', k: 'university', h: 19, p: [1435.5, -77, 1435.5, -103.5, 1512, -103.5, 1512, -77, 1435.5, -77] },
];

const BARRIER_KINDS = { fence: 'chain', wall: 'wall', retaining_wall: 'retaining', hedge: 'hedge' };

/**
 * The gates, bollards and other barriers OpenStreetMap marks on a road or path: 'gate', 'lift' (a
 * barrier arm), 'bollard', 'jersey' (a concrete road barrier), 'chain' (a chain across a track) and
 * 'block' (a concrete block). An unnamed `barrier=yes` says nothing about what's there, so it's left out.
 */
const ROAD_BARRIER_KINDS = { gate: 'gate', swing_gate: 'gate', lift_gate: 'lift', bollard: 'bollard', jersey_barrier: 'jersey', chain: 'chain', block: 'block' };
const OTHER_WAY_WIDTH = 3;

/**
 * Where a barrier stands on the roads and paths it sits on: the narrowest of them (a gate where a
 * footpath meets a street bars the footpath), with the angle across it (radians; across is
 * (cos a, sin a) in x, z) and its width. Null if the barrier isn't on a road or path.
 */
function roadBarrierPlacement(nodeId, waysByNode) {
  let best = null;
  for (const { way, index } of waysByNode.get(nodeId) ?? []) {
    const width = ROAD_KINDS[way.tags.highway]?.[1] ?? OTHER_WAY_WIDTH;
    if (best && best.w <= width) continue;
    const g = way.geometry;
    const a = toLocal(g[Math.max(0, index - 1)].lat, g[Math.max(0, index - 1)].lon);
    const b = toLocal(g[Math.min(g.length - 1, index + 1)].lat, g[Math.min(g.length - 1, index + 1)].lon);
    best = { a: Math.round(Math.atan2(b.x - a.x, -(b.z - a.z)) * 100) / 100, w: width };
  }
  return best;
}

function footprintArea(geometry) {
  let sum = 0;
  const pts = geometry.map((g) => toLocal(g.lat, g.lon));
  for (let i = 0; i < pts.length - 1; i++) sum += pts[i].x * pts[i + 1].z - pts[i + 1].x * pts[i].z;
  return Math.abs(sum) / 2;
}

/** Height in meters: from the map if recorded, else a guess from the building's type and size. */
function buildingHeight(tags, area) {
  if (tags.height) {
    const h = parseFloat(tags.height);
    if (h > 0) return h;
  }
  if (tags['building:levels']) {
    const l = parseFloat(tags['building:levels']);
    if (l > 0) return l * 3.4 + 1;
  }
  const byType = {
    house: 6.5, detached: 6.5, residential: 7, apartments: 11, garage: 3, garages: 3, shed: 3,
    university: 15, college: 15, school: 9, dormitory: 16, commercial: 8, retail: 6.5, church: 12,
    stadium: 25, hospital: 14, industrial: 8, warehouse: 8, roof: 4,
  };
  if (tags.building === 'yes' || tags.building === 'university' || tags.building === 'college') {
    // Big footprints with no type are usually campus or commercial buildings.
    const campus = tags.building !== 'yes';
    if (area > 6000) return campus ? 20 : 14;
    if (area > 2500) return campus ? 17 : 11;
    if (area > 900) return campus ? 14 : 9;
    if (tags.building === 'yes') return area < 120 ? 4 : 6.5;
  }
  return byType[tags.building] ?? 7;
}

/**
 * How a crossing is painted on the street, if it is: `z` for bars (zebra, ladder or
 * continental, and marked crossings that don't say), `l` for two lines.
 */
function crossingStyle(tags) {
  if (tags.highway !== 'crossing' && tags.railway !== 'crossing') {
    if (tags.highway !== 'traffic_signals' || tags.crossing === undefined) return undefined;
  }
  const markings = tags['crossing:markings'];
  if (markings === 'no' || tags.crossing === 'unmarked' || tags.crossing === 'no' || tags.railway === 'crossing') return undefined;
  if (markings === 'lines' || markings === 'dashes' || markings === 'dots') return 'l';
  if (markings || ['marked', 'zebra', 'uncontrolled', 'traffic_signals'].includes(tags.crossing)) return 'z';
  return undefined;
}

/** 1 for a street open one way along the line, -1 for one way against it. */
function oneWay(tags) {
  if (tags.oneway === 'yes' || tags.oneway === '1' || tags.oneway === 'true') return 1;
  if (tags.oneway === '-1' || tags.oneway === 'reverse') return -1;
  return 0;
}

function areaKind(tags) {
  if (tags.natural === 'water' || tags.landuse === 'reservoir' || tags.landuse === 'basin') return 'water';
  if (tags.leisure === 'pitch' || tags.leisure === 'track') return 'pitch';
  if (tags.leisure === 'stadium') return null;
  if (['park', 'garden', 'playground', 'golf_course', 'recreation_ground'].includes(tags.leisure)) return 'park';
  if (['grass', 'meadow', 'village_green', 'cemetery', 'recreation_ground'].includes(tags.landuse)) return 'grass';
  if (tags.landuse === 'forest' || tags.natural === 'wood' || tags.natural === 'scrub') return 'wood';
  if (['farmland', 'farmyard', 'orchard'].includes(tags.landuse)) return 'farm';
  if (tags.amenity === 'parking') return 'parking';
  return null;
}

const PLACE_AMENITIES = new Set([
  'restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'ice_cream', 'pharmacy', 'bank',
  'cinema', 'theatre', 'library', 'post_office', 'fuel', 'marketplace', 'arts_centre',
]);
/** Which tag says what kind of store or venue this is, if it is one. */
function placeKey(tags) {
  if (tags.shop) return 'shop';
  if (tags.amenity && PLACE_AMENITIES.has(tags.amenity)) return 'amenity';
  if (tags.tourism && tags.tourism !== 'information') return 'tourism';
  if (tags.craft) return 'craft';
  return undefined;
}

function placeEntry(tags, kindKey, lat, lon) {
  const p = toLocal(lat, lon);
  return {
    n: tags.name, k: tags[kindKey], x: round(p.x), z: round(p.z),
    ...(tags.opening_hours && { h: tags.opening_hours }),
    ...(tags['addr:street'] && { a: [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ') }),
    ...((tags.website || tags['contact:website']) && { w: tags.website || tags['contact:website'] }),
    ...((tags.phone || tags['contact:phone']) && { t: tags.phone || tags['contact:phone'] }),
  };
}

function centroid(geometry) {
  let lat = 0, lon = 0;
  for (const g of geometry) { lat += g.lat; lon += g.lon; }
  return { lat: lat / geometry.length, lon: lon / geometry.length };
}

const osm = await loadOsm();
/** Whose drop box a post box is: 'f' FedEx, 'u' UPS, or nothing for the US Postal Service's blue boxes. */
/** The public art drawn as a bronze on a plinth: statues, busts and sculptures (murals and the like are flat). */
const ARTWORK_KINDS = new Set(['statue', 'bust', 'sculpture']);

/** An artwork's kind: `c` Cougar Pride (the bronze cougar), `v` The Caring Call, `s` another statue or bust of a person, none for any other sculpture. */
function artworkKind(tags) {
  if (/cougar/i.test(tags.name ?? '')) return { k: 'c' };
  if (/caring call/i.test(tags.name ?? '')) return { k: 'v' };
  if (tags.artwork_type === 'statue' || tags.artwork_type === 'bust') return { k: 's' };
  return {};
}

function postBoxCompany(tags) {
  const who = `${tags.brand ?? ''} ${tags.operator ?? ''}`.toLowerCase();
  if (who.includes('fedex')) return 'f';
  if (who.includes('ups') && !who.includes('usps')) return 'u';
  return undefined;
}

// Which roads and paths each node is on, to find the way a gate or bollard stands across.
const waysByNode = new Map();
for (const el of osm.elements) {
  if (el.type !== 'way' || !el.geometry || !el.tags?.highway) continue;
  el.nodes.forEach((id, index) => {
    if (!waysByNode.has(id)) waysByNode.set(id, []);
    waysByNode.get(id).push({ way: el, index });
  });
}

const roads = [], buildings = [], areas = [], waterways = [], rails = [], places = [], barriers = [], roadBarriers = [], crossings = [], stops = [], signals = [], playgrounds = [], pools = [], hydrants = [], postBoxes = [], turns = [], minis = [], bikeParking = [], fountains = [], picnicTables = [], firePits = [], artworks = [], dogParks = [], benches = [];

for (const el of osm.elements) {
  const tags = el.tags ?? {};
  if (el.type === 'node') {
    const crossing = crossingStyle(tags);
    if (crossing) {
      const p = toLocal(el.lat, el.lon);
      crossings.push({ x: round(p.x), z: round(p.z), s: crossing });
    }
    if (tags.highway === 'stop') {
      const p = toLocal(el.lat, el.lon);
      stops.push(round(p.x), round(p.z));
    }
    if (tags.highway === 'traffic_signals') {
      const p = toLocal(el.lat, el.lon);
      signals.push(round(p.x), round(p.z));
    }
    if (tags.highway === 'turning_circle') {
      const p = toLocal(el.lat, el.lon);
      turns.push(round(p.x), round(p.z));
    }
    if (tags.highway === 'mini_roundabout') {
      const p = toLocal(el.lat, el.lon);
      minis.push(round(p.x), round(p.z));
    }
    if (tags.amenity === 'bicycle_parking') {
      const p = toLocal(el.lat, el.lon);
      const capacity = Number.parseInt(tags.capacity ?? '', 10);
      bikeParking.push({ x: round(p.x), z: round(p.z), ...(capacity > 0 && { c: capacity }) });
    }
    if (tags.tourism === 'artwork' && ARTWORK_KINDS.has(tags.artwork_type)) {
      const p = toLocal(el.lat, el.lon);
      artworks.push({ x: round(p.x), z: round(p.z), ...artworkKind(tags) });
    }
    if (tags.amenity === 'bench' || tags.leisure === 'bench') {
      const p = toLocal(el.lat, el.lon);
      benches.push({ x: round(p.x), z: round(p.z), ...(tags.backrest === 'no' && { n: 1 }) });
    }
    if (tags.emergency === 'fire_hydrant') {
      const p = toLocal(el.lat, el.lon);
      hydrants.push(round(p.x), round(p.z));
    }
    if (tags.amenity === 'fountain') {
      const p = toLocal(el.lat, el.lon);
      fountains.push({ x: round(p.x), z: round(p.z) });
    }
    if (tags.leisure === 'picnic_table') {
      const p = toLocal(el.lat, el.lon);
      picnicTables.push({ x: round(p.x), z: round(p.z), ...(tags.material === 'metal' && { m: 'm' }) });
    }
    if (tags.leisure === 'firepit') {
      const p = toLocal(el.lat, el.lon);
      firePits.push({ x: round(p.x), z: round(p.z) });
    }
    if (tags.amenity === 'post_box') {
      const p = toLocal(el.lat, el.lon);
      const company = postBoxCompany(tags);
      postBoxes.push({ x: round(p.x), z: round(p.z), ...(company && { o: company }) });
    }
    const roadBarrier = ROAD_BARRIER_KINDS[tags.barrier];
    const placement = roadBarrier && roadBarrierPlacement(el.id, waysByNode);
    if (placement) {
      const p = toLocal(el.lat, el.lon);
      roadBarriers.push({ k: roadBarrier, x: round(p.x), z: round(p.z), ...placement, ...(tags.material === 'wood' && { m: 'w' }) });
    }
    const kindKey = placeKey(tags);
    if (!tags.name || !kindKey) continue;
    places.push(placeEntry(tags, kindKey, el.lat, el.lon));
    continue;
  }
  if (el.type === 'relation') {
    if (!tags.building) continue;
    for (const ring of outerRings(el)) {
      buildings.push({ p: flatPoints(ring), h: round(buildingHeight(tags, footprintArea(ring))), k: tags.building, ...(tags.name && { n: tags.name }) });
    }
    continue;
  }
  if (!el.geometry) continue;
  // A wall, fence or hedge (a fence can also be the edge of a mapped area, so this doesn't stop here).
  if (BARRIER_KINDS[tags.barrier] && el.geometry.length >= 2) {
    const kind = tags.barrier === 'fence' && tags.fence_type && tags.fence_type !== 'chain_link' ? 'fence' : BARRIER_KINDS[tags.barrier];
    const height = parseFloat(tags.height);
    barriers.push({ k: kind, p: flatPoints(el.geometry), ...(height > 0 && height < 6 && { h: height }) });
  }
  // A gate mapped as a short line across an opening in a fence.
  if (ROAD_BARRIER_KINDS[tags.barrier] === 'gate' && el.geometry.length === 2) {
    const [a, b] = el.geometry.map((g) => toLocal(g.lat, g.lon));
    roadBarriers.push({ k: 'gate', x: round((a.x + b.x) / 2), z: round((a.z + b.z) / 2), a: Math.round(Math.atan2(b.z - a.z, b.x - a.x) * 100) / 100, w: round(Math.hypot(b.x - a.x, b.z - a.z)), l: 1 });
  }
  // A statue or sculpture mapped as a small area: placed at its middle.
  if (tags.tourism === 'artwork' && ARTWORK_KINDS.has(tags.artwork_type) && !tags.building && el.geometry.length > 3) {
    const c = centroid(el.geometry.slice(1));
    const p = toLocal(c.lat, c.lon);
    artworks.push({ x: round(p.x), z: round(p.z), ...artworkKind(tags) });
  }
  if (tags.building && !DEMOLISHED.has(el.id)) {
    const b = { p: flatPoints(el.geometry), h: round(buildingHeight(tags, footprintArea(el.geometry))), k: tags.building };
    if (tags.name) b.n = tags.name;
    if (tags['building:colour']) b.c = tags['building:colour'];
    if (tags['roof:shape']) b.r = tags['roof:shape'];
    const kindKey = placeKey(tags);
    if (tags.name && kindKey) {
      // A store mapped as a whole building: also list it as a place.
      const c = centroid(el.geometry);
      places.push(placeEntry(tags, kindKey, c.lat, c.lon));
    }
    buildings.push(b);
  } else if (tags.highway && ROAD_KINDS[tags.highway]) {
    const [kind, width] = ROAD_KINDS[tags.highway];
    if (tags.area === 'yes') continue;
    const sides = kind === 'major' || kind === 'minor' ? sidewalkSides(tags) : undefined;
    roads.push({
      k: kind, w: tags.lanes ? Math.max(width, parseFloat(tags.lanes) * 3.4) : width, p: flatPoints(el.geometry),
      ...(tags.name && { n: tags.name }), ...(tags.bridge === 'yes' && { b: 1 }),
      ...(sides && { sw: sides }), ...(tags.footway === 'sidewalk' && { f: 1 }),
      ...(kind === 'path' && tags.footway !== 'sidewalk' && { s: trailSurface(tags) }),
      ...(tags.service === 'parking_aisle' && { a: 1 }),
      ...(tags.highway === 'steps' && { st: tags.handrail === 'yes' ? 2 : 1 }),
      ...(kind !== 'path' && oneWay(tags) && { o: oneWay(tags) }), ...(kind !== 'path' && parseInt(tags.lanes) > 0 && { l: parseInt(tags.lanes) }),
    });
  } else if (tags.waterway === 'river' || tags.waterway === 'stream') {
    // Stretches piped under roads and car parks (culverts) can't be seen.
    if (tags.tunnel && tags.tunnel !== 'no') continue;
    const river = tags.waterway === 'river';
    // Small creeks marked intermittent run only in wet months: drawn as a grassy dip.
    waterways.push({ w: river ? 9 : 3, p: flatPoints(el.geometry), ...(!river && tags.intermittent === 'yes' && { d: 1 }) });
  } else if (tags.railway === 'rail' || tags.railway === 'disused' || tags.railway === 'abandoned') {
    // Disused lines still have their track in the ground; abandoned ones don't (some are trails now).
    // Bridges are left out: the track is laid on the ground.
    if (tags.railway !== 'abandoned' && !(tags.bridge && tags.bridge !== 'no')) rails.push({ p: flatPoints(el.geometry), ...(tags.railway === 'disused' && { d: 1 }) });
  } else {
    const kind = areaKind(tags);
    const g = el.geometry;
    const closed = g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
    if (kind && closed) areas.push({ k: kind, p: flatPoints(g), ...(kind === 'pitch' && { s: pitchKind(tags) }), ...(kind === 'parking' && lotSurface(tags) && { m: lotSurface(tags) }), ...(kind === 'farm' && tags.landuse !== 'farmland' && { f: tags.landuse === 'orchard' ? 'o' : 'y' }) });
    // Playgrounds stay parks (grass, trees), and are also listed on their own for their wood chips and play equipment.
    if (tags.leisure === 'playground' && closed) playgrounds.push(flatPoints(g));
    // Dog parks: fenced runs, drawn with bare ground, a fence and a gate.
    if (tags.leisure === 'dog_park' && closed) dogParks.push(flatPoints(g));
    // A fountain mapped by its basin's outline.
    if (tags.amenity === 'fountain' && closed) {
      const middle = centroid(g.slice(1));
      const c = toLocal(middle.lat, middle.lon);
      fountains.push({ x: round(c.x), z: round(c.z), p: flatPoints(g) });
    }
    // A picnic site mapped as an area has a table in the middle; a fire pit mapped as an area keeps its outline.
    if ((tags.tourism === 'picnic_site' || tags.leisure === 'picnic_table' || tags.leisure === 'firepit') && closed) {
      const middle = centroid(g.slice(1));
      const c = toLocal(middle.lat, middle.lon);
      if (tags.leisure === 'firepit') firePits.push({ x: round(c.x), z: round(c.z), p: flatPoints(g) });
      else picnicTables.push({ x: round(c.x), z: round(c.z), ...(tags.material === 'metal' && { m: 'm' }) });
    }
    // Swimming pools (none of Pullman's mapped ones are under a roof), drawn with water, a deck and a cover off-season.
    if (tags.leisure === 'swimming_pool' && closed && tags.indoor !== 'yes' && tags.covered !== 'yes') pools.push({ p: flatPoints(g), ...(tags.sport === 'swimming' && { l: 1 }) });
  }
}

await mkdir('public/data', { recursive: true });
buildings.push(...UNMAPPED_BUILDINGS);

const out = { attribution: '© OpenStreetMap contributors', roads, buildings, areas, waterways, rails, places, barriers, roadBarriers, crossings, stops, signals, playgrounds, pools, hydrants, postBoxes, turns, minis, bikeParking, fountains, picnicTables, firePits, artworks, dogParks, benches };
await writeFile('public/data/map.json', JSON.stringify(out));
console.log(`crossings ${crossings.length}, stop signs ${stops.length / 2}, traffic signals ${signals.length / 2}, roads ${roads.length}, buildings ${buildings.length}, areas ${areas.length}, waterways ${waterways.length}, rails ${rails.length}, places ${places.length}, barriers ${barriers.length}, gates and bollards ${roadBarriers.length}, playgrounds ${playgrounds.length}, pools ${pools.length}, hydrants ${hydrants.length / 2}, post boxes ${postBoxes.length}, turning circles ${turns.length / 2}, mini roundabouts ${minis.length / 2}, bike parking ${bikeParking.length}, fountains ${fountains.length}, picnic tables ${picnicTables.length}, fire pits ${firePits.length}, artworks ${artworks.length}, dog parks ${dogParks.length}, benches ${benches.length}`);
