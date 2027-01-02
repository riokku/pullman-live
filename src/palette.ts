// The map's colours, in one place so the look can be tuned easily.
export const PALETTE = {
  sky: '#9ccbea',
  /** A warm haze, so the far hills soften to gold like a painted backdrop. */
  fog: '#efe2c6',
  ground: '#9fc777',
  farm: '#dcc98f',
  /** Fields beyond the edge of the map (the Palouse hills). */
  countryside: '#c9cc8e',
  park: '#86bd62',
  grass: '#98c76f',
  wood: '#6f9e5c',
  pitch: '#7fbf6a',
  /** A parking lot's asphalt, close to the side streets', so its aisles belong to it. */
  parking: '#7e7974',
  /** The river, creeks and ponds: deep teal mid-stream, jade over the shallows, sandy at the edges. Clearer than the real, silty water (decision 0241). */
  waterDeep: '#2b6670',
  waterMid: '#5b9c86',
  waterShallow: '#b3a271',
  /** Painted on the ground under the water (ponds and channels). */
  water: '#76806a',
  /** The muddy edge of each bank. */
  mud: '#9b9174',
  /** The strip of tall grass along each bank (it turns golden in summer, like the rest). */
  bankGrass: '#97ad66',
  /** A small creek that only runs in wet months: a grassy dip. */
  dryCreek: '#7fa262',
  sidewalk: '#e7dfcf',
  /** Concrete curbs, a little brighter than the sidewalk so their edge shows. */
  curb: '#ece6da',
  /** The gravel shoulder of a street with no curb (out of town). */
  shoulder: '#c9c0aa',
  /** Walls and fences from OpenStreetMap. */
  wall: '#c4bcae',
  chainLink: '#9aa1a4',
  fence: '#b59c7b',
  hedge: '#5f8a4c',
  /** a playground's wood chips */
  woodChips: '#d2b48a',
  /** The bare, trodden ground of a dog run. */
  packedDirt: '#b49c7c',
  /** Warm stone greys rather than blue asphalt, like a painted street (decision 0010). */
  roadMajor: '#76706c',
  roadMinor: '#857e78',
  /** the brick streets: `roads.ts` lays bricks wherever a street is this red */
  roadBrick: '#925c4c',
  roadService: '#958d85',
  roadLine: '#f2d36b',
  /** White road paint: lane lines, crosswalks and stop lines (a warm white, as if painted). */
  roadPaint: '#f1ece0',
  rail: '#8a7a6a',
};

/** Wall colours by building type; one is picked per building. */
export const BUILDING_COLOURS: Record<string, string[]> = {
  house: ['#f3e3c3', '#e9d3b4', '#d9e2cf', '#cfdbe3', '#f0d9c8', '#e6e0cf', '#f5ecd6'],
  apartments: ['#e8dccb', '#d8cdbd', '#e2d6c2', '#cfc6b8', '#ddd2c4'],
  university: ['#b5654f', '#a85a47', '#c07a5f', '#c9b49a', '#b86b55'],
  commercial: ['#e7c9a1', '#d9b38c', '#e5d3b8', '#c8a98a', '#efdcc1', '#d5bfa3'],
  civic: ['#dcd0bc', '#cdbfa8'],
  shed: ['#c9b79c', '#b8a68b'],
};

export const ROOF_COLOURS: Record<string, string[]> = {
  // Bolder storybook roofs: terracotta, slate blue, moss and brown (decision 0010).
  house: ['#a8604a', '#7d6a62', '#5f7a8c', '#b4744f', '#86705f', '#5c7a66'],
  apartments: ['#a29b93', '#958f88', '#aca49a', '#8f8a86'],
  university: ['#c4bdb2', '#b7b0a6', '#cdc6bb', '#aea79e'],
  commercial: ['#c1bbb3', '#b3ada6', '#cac4bb', '#a9a39c'],
  civic: ['#b3aca4'],
  shed: ['#9a8a7a'],
};

/** Groups OpenStreetMap building types into our colour families. */
export function buildingFamily(kind: string): keyof typeof BUILDING_COLOURS {
  switch (kind) {
    case 'house': case 'detached': case 'semidetached_house': case 'terrace': case 'residential':
    case 'static_caravan':
      return 'house';
    case 'apartments': case 'dormitory': case 'hotel':
      return 'apartments';
    case 'university': case 'college': case 'school': case 'sports_hall': case 'stadium': case 'museum':
      return 'university';
    case 'retail': case 'commercial': case 'office': case 'industrial': case 'warehouse':
      return 'commercial';
    case 'church': case 'public': case 'hospital': case 'civic':
      return 'civic';
    case 'garage': case 'garages': case 'shed': case 'carport': case 'roof': case 'greenhouse':
    case 'barn': case 'farm_auxiliary': case 'storage_tank': case 'toilets': case 'guardhouse':
      return 'shed';
    default:
      return 'house';
  }
}

/** The place categories, in the order the filter chips show them. */
export const PLACE_CATEGORIES = [
  { label: 'Food & drink', colour: '#e8833a' },
  { label: 'Groceries', colour: '#4caf50' },
  { label: 'Things to do', colour: '#9b59b6' },
  { label: 'Services', colour: '#3a8fd8' },
  { label: 'Shop', colour: '#d64f7a' },
] as const;

/** Store and venue categories, for pin colours and card labels. */
export function placeCategory(kind: string): { label: string; colour: string } {
  const food = ['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'ice_cream', 'bakery', 'coffee', 'deli', 'confectionery', 'alcohol', 'beverages'];
  const groceries = ['supermarket', 'convenience', 'marketplace', 'greengrocer', 'butcher', 'variety_store'];
  const fun = ['cinema', 'theatre', 'arts_centre', 'museum', 'attraction', 'historic_street', 'gallery', 'books', 'games', 'toys', 'music', 'sports', 'outdoor', 'bicycle'];
  const services = ['bank', 'pharmacy', 'post_office', 'fuel', 'library', 'hairdresser', 'beauty', 'laundry', 'dry_cleaning', 'car_repair', 'hotel', 'motel', 'guest_house'];
  if (food.includes(kind)) return { label: 'Food & drink', colour: '#e8833a' };
  if (groceries.includes(kind)) return { label: 'Groceries', colour: '#4caf50' };
  if (fun.includes(kind)) return { label: 'Things to do', colour: '#9b59b6' };
  if (services.includes(kind)) return { label: 'Services', colour: '#3a8fd8' };
  return { label: 'Shop', colour: '#d64f7a' };
}

/** "fast_food" → "Fast food" */
export function prettyKind(kind: string): string {
  const s = kind.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
