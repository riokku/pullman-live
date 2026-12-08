// The part of Pullman the map covers. Keep in sync with tools/area.mjs.
export const AREA = {
  south: 46.7085,
  north: 46.7535,
  west: -117.2125,
  east: -117.1415,
};

const ORIGIN = {
  lat: (AREA.south + AREA.north) / 2,
  lon: (AREA.west + AREA.east) / 2,
};

const METERS_PER_DEG_LAT = 110_540;
const METERS_PER_DEG_LON = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

/** Latitude/longitude to map meters: x = east, z = south (three.js convention). */
export function toLocal(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - ORIGIN.lon) * METERS_PER_DEG_LON,
    z: -(lat - ORIGIN.lat) * METERS_PER_DEG_LAT,
  };
}
