import type { MapBuilding } from './data';
import { footprint } from './buildings';

/**
 * What the buildings OpenStreetMap leaves unlabelled really are (decision 0021). About a hundred
 * buildings, mostly out in the country, are only tagged `building=yes`, so the map couldn't tell a
 * farmhouse from a machine shed and drew them as plain blocks. Each one here was checked by eye and
 * is given the tag OpenStreetMap would have, so the storybook kits build it: houses, townhouse rows,
 * barns, sheds, shops and offices. Each building is found by the middle of its outline (x east, z south,
 * metres from the map's centre, as `tools/area.mjs` places them).
 */
const SURVEYED: { tag: string; at: [number, number][] }[] = [
  // Houses out in the country and a few in town, from mobile homes to big farmhouses.
  {
    tag: 'house',
    at: [
      [-2122, -2099], [-2110, 2263], [-1684, -918], [-1741, -1099], [-1461, 2115], [-1447, 2189],
      [-1438, 2175], [-1511, 2126], [-489, -82], [-430, -82], [-473, -82], [-448, -82], [-678, 2245],
      [-652, 2208], [-667, 2198], [-399, -49], [57, 7], [716, -2260], [939, 2277], [993, 2254],
      [998, 2300], [1180, 2488], [1371, -577], [1324, -555], [1286, 1127], [1697, 2063], [2162, -459],
      [2077, -722], [2603, -2416], [2682, -2322], [2671, -1020], [2701, 934],
    ],
  },
  // Rows of two-storey townhouses.
  {
    tag: 'apartments',
    at: [
      [495, -998], [492, -983], [492, -968], [502, -950], [1136, 465], [1199, 475], [1168, 465],
      [1168, 482], [1137, 482], [1173, 442], [1177, 426], [1178, 1143], [1191, 1142], [1123, 1187],
      [1148, 1195], [1127, 1203], [1201, 459], [1210, 421], [1206, 437], [1203, 1141], [1216, 1140],
      [1229, 1137], [1241, 1136], [1911, -1826],
    ],
  },
  // Steel barns, workshops and machine sheds, a quonset hut and a long shed by a running track.
  {
    tag: 'farm_auxiliary',
    at: [
      [-1744, -1145], [-1431, 2117], [-432, 2043], [-380, 1978], [527, -1139], [1180, 377], [853, 2079],
      [1225, -317], [1411, 609], [1598, 576], [1765, -341], [2113, -745], [2321, 1298], [2285, 1230],
      [2520, -868], [2668, -768], [2537, 61], [2574, 131],
    ],
  },
  // Barns painted red.
  {
    tag: 'barn',
    at: [
      [-1724, -1132], [-1243, 2182], [-1225, 2145], [2631, -2388],
    ],
  },
  // Small sheds and huts: pump houses, a guardhouse, park toilets, press boxes and garden sheds.
  {
    tag: 'shed',
    at: [
      [-2092, 2239], [-194, -2225], [-168, 2036], [793, -1784], [871, 354], [1167, 1185], [1570, -1782],
      [1340, -299], [1582, 569], [1747, -394], [1649, 302], [2114, -1687], [2351, -323], [2652, -1115],
    ],
  },
  // Small shops and restaurants along Bishop Boulevard, Grand Avenue and Main Street.
  {
    tag: 'retail',
    at: [
      [-368, 57], [-373, 1870], [-373, 1898], [-202, 1902], [-260, 2031], [55, 146], [445, -1017],
      // Via Family Chiropractic, a clinic with a shop front on Kamiaken Street (decision 0024).
      [-150, 42],
    ],
  },
  // Offices, clinics, a church, a tennis clubhouse and the flat-roofed service buildings.
  {
    tag: 'commercial',
    at: [
      [-418, 1944], [-383, 5], [-383, 21], [344, -1079], [754, -2235], [613, -2114],
      [507, 2245], [942, -2096], [1779, -575], [1667, 109], [2553, -579],
    ],
  },
];

/** How far (metres) the middle of a building's outline may be from a surveyed point. */
const REACH = 2;

/**
 * Shops whose front faces neither the street of their address nor the nearest street, checked by
 * eye (decision 0024): each found by the middle of its outline, with a point its shop front faces.
 */
const SURVEYED_FRONTS: { at: [number, number]; faces: [number, number] }[] = [
  // Dollar Tree and Pets are People Too face their parking lot to the west, not the service road behind.
  { at: [-258, 1898], faces: [-320, 1897] },
  // Papa Murphy's and Shin's Asian Market face their parking lot to the west, not the grass bank by Bishop Blvd.
  { at: [-487, 1520], faces: [-540, 1520] },
  // The shop west of Dollar Tree faces its parking aisle to the west, not the little building just south of it.
  { at: [-373, 1870], faces: [-420, 1870] },
  // The big store south-east of Dollar Tree faces its parking lot and entrance to the south, not the loading yard.
  { at: [-79, 2043], faces: [-79, 2110] },
  // The shop just east of Dollar Tree faces its parking lot to the east, not the dirt bank.
  { at: [-202, 1902], faces: [-160, 1902] },
  // The long shop east of WSECU faces the parking rows along its south side, not the corner.
  { at: [54, 1759], faces: [54, 1800] },
  // The red-roofed shops north of that one face the same lot to the west.
  { at: [-521, 1416], faces: [-575, 1415] },
  // The building north of Papa Murphy's faces its parking lot to the west, not the grass bank by the highway.
  { at: [-510, 1441], faces: [-560, 1440] },
  // The shop by Imported Car Service faces its paved yard to the south, not the creek bank.
  { at: [927, 1226], faces: [927, 1270] },
  // The shop near Chase faces the parking lot to the north-east, not the wall of the building next door.
  { at: [-368, 57], faces: [-330, 20] },
  // Tokyo Seoul faces its parking lot to the east, not the drive lane behind.
  { at: [552, 416], faces: [600, 416] },
  // The L-shaped shops face their courtyard parking to the east, not the street behind.
  { at: [214, -824], faces: [240, -824] },
];

/** The point a shop's front faces, if it was checked by eye; null if it wasn't. */
export function surveyedFront(ring: readonly [number, number][]): [number, number] | null {
  const [x, z] = middleOf(ring);
  return SURVEYED_FRONTS.find(({ at: [px, pz] }) => Math.abs(px - x) <= REACH && Math.abs(pz - z) <= REACH)?.faces ?? null;
}

/**
 * The colours of the biggest flat roofs, looked at in aerial photos (decision 0212): each found by the
 * middle of its outline. A roof of two colours has the one that covers most of it.
 */
const SURVEYED_ROOFS: { at: [number, number]; colour: string }[] = [
  { at: [-672, -1850], colour: '#e6e3d8' }, // a school, mostly white
  { at: [-856, 414], colour: '#e6e3d8' }, //   a school, white with a grey front
  { at: [-310, -1062], colour: '#8f8473' }, // a school, brown
  { at: [-88, 1380], colour: '#a99b87' }, //   taupe, with a white middle
  { at: [566, 2042], colour: '#b4b6b3' }, //   the hospital, pale grey and white
  { at: [-79, 2043], colour: '#bfc3c1' }, //   a big store, pale grey metal
  { at: [439, 1751], colour: '#6f7980' }, //   slate blue
  { at: [480, 1478], colour: '#aca69b' }, //   warm grey
  { at: [1116, -1480], colour: '#c2c6c4' }, // pale grey
  { at: [792, 1662], colour: '#5f6970' }, //   a hotel, dark slate
  { at: [1557, -2227], colour: '#e6e3d8' }, // white
  { at: [1020, -2342], colour: '#85857b' }, // half dark grey, half white
];

/** The colour of a big building's flat roof, if it was looked up in the aerial photos; null if it wasn't. */
export function surveyedRoof(ring: readonly [number, number][]): string | null {
  const [x, z] = middleOf(ring);
  return SURVEYED_ROOFS.find(({ at: [px, pz] }) => Math.abs(px - x) <= REACH && Math.abs(pz - z) <= REACH)?.colour ?? null;
}

function middleOf(ring: readonly [number, number][]): [number, number] {
  return [ring.reduce((sum, p) => sum + p[0], 0) / ring.length, ring.reduce((sum, p) => sum + p[1], 0) / ring.length];
}

/** The tag a building would have in OpenStreetMap, if it was checked by eye; null if it wasn't. */
export function surveyedTag(ring: readonly [number, number][]): string | null {
  const [x, z] = middleOf(ring);
  for (const { tag, at } of SURVEYED) {
    if (at.some(([px, pz]) => Math.abs(px - x) <= REACH && Math.abs(pz - z) <= REACH)) return tag;
  }
  return null;
}

/** Fills in the tags of the surveyed buildings, in place, so every part of the map sees them. */
export function fillSurveyedTags(buildings: MapBuilding[]): void {
  for (const building of buildings) {
    const tag = surveyedTag(footprint(building.p));
    if (tag) building.k = tag;
  }
}
