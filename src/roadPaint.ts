import type { MapRoad } from './data';

/**
 * How Pullman's streets are really painted, checked street by street against aerial photos
 * (decision 0038). OpenStreetMap says how many lanes a street has, but not what's painted
 * between them or along its edges, so this table says it for each street the map paints.
 */
export interface StreetPaint {
  /** the street's name, as OpenStreetMap gives it */
  street: string;
  /** only the stretches of the street whose middle is in this range east (x) or south (z), in metres */
  x?: [number, number];
  z?: [number, number];
  /**
   * The line down the middle of a two-way street: a double solid yellow line (where you
   * mustn't pass), a single dashed yellow line (quiet streets, where you may), or no line at all.
   */
  centre?: Centre;
  /** White lines along both edges: a fog line just in from the edge, or a bike lane's line 1.5 m in. */
  edges?: Edges;
  /** how many lanes are painted, where OpenStreetMap doesn't say */
  lanes?: number;
}

export type Centre = 'double' | 'dashed' | 'none';
export type Edges = 'fog' | 'bike';

/** How far in from the edge of the street each kind of edge line is painted (m). */
export const EDGE_INSET: Record<Edges, number> = { fog: 0.45, bike: 1.5 };

/** The surveyed streets. Where a street has more than one entry, the first that matches wins. */
export const STREET_PAINT: readonly StreetPaint[] = [
  // Highways and country roads: a fog line along each edge.
  { street: 'Davis Way', edges: 'fog' },
  // Davis Way is four lanes from the Old Wawawai Road junction down into town.
  { street: 'Northwest Davis Way', x: [-1300, -390], edges: 'fog', lanes: 4 },
  { street: 'Northwest Davis Way', edges: 'fog' },
  { street: 'Northwest Old Wawawai Road', edges: 'fog' },
  { street: 'Southwest Old Wawawai Road', edges: 'fog' },
  { street: 'Northwest Terre View Drive', edges: 'fog' },
  { street: 'Northeast Terre View Drive', edges: 'fog' },
  { street: 'Southeast TerreView Drive', edges: 'fog' },
  { street: 'Southeast Johnson Road', edges: 'fog' },
  { street: 'Northeast North Fairway Road', edges: 'fog' },
  { street: 'Northeast Stadium Way', edges: 'fog' },
  // Grand Avenue north of the Stadium Way junction, and south of town up the hill.
  { street: 'North Grand Avenue', z: [-Infinity, -1100], edges: 'fog' },
  { street: 'South Grand Avenue', z: [1000, Infinity], edges: 'fog' },
  // Main Street east of downtown, out past campus.
  { street: 'East Main Street', x: [300, Infinity], edges: 'fog' },

  // Bike lanes along both sides.
  { street: 'Southeast Bishop Boulevard', edges: 'bike' },
  { street: 'East Grimes Way', edges: 'bike' },
  { street: 'Northeast Cougar Way', edges: 'bike' },

  // Quieter streets with a single dashed yellow line.
  { street: 'Northwest Hall Drive', centre: 'dashed' },
  { street: 'Northeast Orchard Drive', centre: 'dashed' },
  { street: 'West Main Street', centre: 'dashed' },
  { street: 'Northeast Maiden Lane', centre: 'dashed' },
  { street: 'Northeast Merman Drive', centre: 'dashed' },
  { street: 'Northeast Opal Street', centre: 'dashed' },
  { street: 'Northeast Campus Street', centre: 'dashed' },
  { street: 'Northwest Stadium Way', centre: 'dashed' },
  // Greyhound Way: no paint along the west stretch through the houses, dashed further east.
  { street: 'Northwest Greyhound Way', x: [-Infinity, -700], centre: 'none' },
  { street: 'Northwest Greyhound Way', centre: 'dashed' },
  // Valley Road: no paint below the apartments at its west end, dashed further east.
  { street: 'Northeast Valley Road', x: [-Infinity, 1000], centre: 'none' },
  { street: 'Northeast Valley Road', centre: 'dashed' },

  // Streets OpenStreetMap counts as collectors, but with no lines painted on them.
  { street: 'Southeast Spring Street', centre: 'none' },
  { street: 'Northwest Park Street', centre: 'none' },
  { street: 'Northwest Larry Street', centre: 'none' },
  { street: 'Northeast B Street', centre: 'none' },
  { street: 'Northeast Colorado Street', centre: 'none' },
  { street: 'Northwest Guy Street', centre: 'none' },
  // (Wide for their parked cars: see `curbParking.ts`.)
  { street: 'Northeast Oak Street', centre: 'none' },
  { street: 'Northeast California Street', centre: 'none' },
  { street: 'Northeast Ruby Street', centre: 'none' },
  { street: 'Northeast Kamiaken Street', z: [-190, -100], centre: 'none' },
  { street: 'Northwest True Street', centre: 'none' },
  { street: 'Northeast Whitman Street', centre: 'none' },
  { street: 'Northwest Whitman Street', centre: 'none' },
  { street: 'Northwest State Street', z: [-Infinity, -600], centre: 'none' },
];

/** What's painted on one stretch of street. */
export interface Paint {
  centre: Centre;
  edges: Edges | null;
  /** how many lanes, if the survey says (otherwise OpenStreetMap's count, or two) */
  lanes?: number;
}

/**
 * The paint on a stretch of street: from the survey table, or else a double yellow line,
 * with fog lines only on main roads out in the country (no sidewalk either side).
 */
export function paintOf(road: MapRoad, table: readonly StreetPaint[] = STREET_PAINT): Paint {
  const fallback: Paint = { centre: 'double', edges: road.sw === 'nn' && road.k === 'major' ? 'fog' : null };
  if (!road.n) return fallback;
  const [mx, mz] = middleOf(road);
  const entry = table.find((e) => e.street === road.n && inRange(mx, e.x) && inRange(mz, e.z));
  if (!entry) return fallback;
  const paint: Paint = { centre: entry.centre ?? fallback.centre, edges: entry.edges ?? fallback.edges };
  if (entry.lanes) paint.lanes = entry.lanes;
  return paint;
}

const inRange = (v: number, range?: [number, number]) => !range || (v >= range[0] && v <= range[1]);

/** The middle of the box round a street's line. */
function middleOf(road: MapRoad): [number, number] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i + 1 < road.p.length; i += 2) {
    x0 = Math.min(x0, road.p[i]); x1 = Math.max(x1, road.p[i]);
    z0 = Math.min(z0, road.p[i + 1]); z1 = Math.max(z1, road.p[i + 1]);
  }
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}
